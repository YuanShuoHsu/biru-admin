import { type APIRequestContext, type Browser, expect } from "@playwright/test";

import type { components } from "@/types/api";
import type {
  AttendanceRequest,
  AttendanceShift,
  SaveAttendanceEmployee,
} from "@/types/attendance";

import { postAuth, registerMember, signInWithTotp } from "./accounts";
import { API_URL } from "./catalogItems";
import { test as storeTest } from "./stores";

type SaveAttendanceSettings =
  components["schemas"]["SaveAttendanceSettingsDto"];

const DAY_MS = 24 * 60 * 60 * 1000;
const STAFF_NAME = "E2E staff";

interface Staff {
  email: string;
  name: string;
  request: APIRequestContext;
}

export interface Employee extends Staff {
  id: string;
}

export interface AttendanceApi {
  createShifts: (
    shifts: { date: string; employeeId: string; from?: string; to?: string }[],
  ) => Promise<AttendanceShift[]>;
  requests: () => Promise<AttendanceRequest[]>;
  saveSettings: (changes: Partial<SaveAttendanceSettings>) => Promise<unknown>;
  shifts: () => Promise<AttendanceShift[]>;
  url: string;
}

export const today = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Taipei" }).format();

export const addDays = (date: string, days: number) =>
  new Date(Date.parse(date) + days * DAY_MS).toISOString().slice(0, 10);

export const weekdayOf = (date: string) => new Date(date).getUTCDay();

// 例假與休息日避開今天；要在今天上班的測試，遇到週五、週六才不會失敗
export const restDaysAwayFromToday = () => {
  const weekday = weekdayOf(today());

  return {
    regularLeaveWeekday: (weekday + 2) % 7,
    restDayWeekday: (weekday + 3) % 7,
  };
};

export const at = (date: string, time: string) => `${date}T${time}:00+08:00`;

// 日期欄位依序是月、日、年
export const dateDigits = (date: string) => {
  const [year, month, day] = date.split("-");

  return `${month}${day}${year}`;
};

// 種子資料只有元旦是國定假日；挑連續三週都碰不到的，回傳第一週的星期日
export const rosterSunday = () => {
  let sunday = addDays(today(), 7 - weekdayOf(today()));
  while (
    Array.from({ length: 21 }, (_, index) => addDays(sunday, index)).some(
      (date) => date.endsWith("-01-01"),
    )
  )
    sunday = addDays(sunday, 7);

  return sunday;
};

export const json = async <T>(
  response: Awaited<ReturnType<APIRequestContext["get"]>>,
) => {
  expect(response.ok(), await response.text()).toBe(true);

  return (await response.json()) as T;
};

const userIdOf = async (request: APIRequestContext) =>
  (
    await json<{ user: { id: string } }>(
      await request.get(`${API_URL}/api/auth/get-session`),
    )
  ).user.id;

export const saveEmployee = async (
  storeAdmin: APIRequestContext,
  { url }: AttendanceApi,
  request: APIRequestContext,
  changes: Partial<SaveAttendanceEmployee> = {},
) => {
  const { id } = await json<{ id: string }>(
    await storeAdmin.put(`${url}/employees`, {
      data: {
        birthDate: "1995-01-01",
        childcareReductionPeriods: [],
        hiredAt: at(addDays(today(), -30), "00:00"),
        indigenousHolidays: [],
        legalStatus: "national",
        nursingPeriods: [],
        pregnancyPeriods: [],
        // 週五例假、週六休息
        regularLeaveWeekday: 5,
        restDayWeekday: 6,
        studentVacations: [],
        userId: await userIdOf(request),
        workPermits: [],
        ...changes,
      } satisfies SaveAttendanceEmployee,
    }),
  );

  return id;
};

export const newStaffPage = async (browser: Browser, { request }: Staff) => {
  const context = await browser.newContext({
    storageState: await request.storageState(),
  });

  return context.newPage();
};

// 開店的平台管理員是店主，另外請一位店長
export const test = storeTest.extend<
  { attendance: AttendanceApi; colleague: Staff; employee: Employee },
  { staff: Staff }
>({
  attendance: async ({ store, storeAdmin }, provide) => {
    const url = `${API_URL}/api/organizations/${store.slug}/attendance`;
    const saveSettings = async (changes: Partial<SaveAttendanceSettings>) =>
      json(
        await storeAdmin.put(`${url}/settings`, {
          data: {
            allowedIps: ["127.0.0.1", "::1"],
            graceMinutes: 0,
            latitude: 25.0427,
            longitude: 121.5119,
            overtimeAgreedFrom: "2026-01-01",
            overtimeExtensionPeriods: [],
            paydayNextMonth: false,
            radiusMeters: 100,
            ...changes,
          } satisfies SaveAttendanceSettings,
        }),
      );
    await saveSettings({});
    const list = async <T>(path: string) =>
      (
        await json<{ data: T[] }>(
          await storeAdmin.get(`${url}/${path}`, { params: { limit: 100 } }),
        )
      ).data;

    await provide({
      createShifts: async (shifts) =>
        json(
          await storeAdmin.post(`${url}/shifts`, {
            data: {
              shifts: shifts.map(
                ({ date, employeeId, from = "09:00", to = "18:00" }) => ({
                  employeeId,
                  endsAt: at(date, to),
                  startsAt: at(date, from),
                }),
              ),
            },
          }),
        ),
      requests: () => list("requests"),
      saveSettings,
      shifts: () => list("shifts"),
      url,
    });
  },
  // 已加入門市，還沒設定成員工
  colleague: async ({ staff, store, storeAdmin }, provide) => {
    const invited = await json<{ id: string }>(
      await postAuth(storeAdmin, "organization/invite-member", {
        email: staff.email,
        organizationId: store.id,
        role: "admin",
      }),
    );
    await json(
      await postAuth(staff.request, "organization/accept-invitation", {
        invitationId: invited.id,
      }),
    );

    await provide(staff);
  },
  employee: async ({ attendance, colleague, storeAdmin }, provide) => {
    await provide({
      ...colleague,
      id: await saveEmployee(storeAdmin, attendance, colleague.request),
    });
  },
  staff: [
    async ({ playwright }, provide) => {
      const { email, password, request, secret } = await registerMember(
        playwright,
        STAFF_NAME,
      );
      await signInWithTotp(request, { email, password, secret });
      await provide({ email, name: STAFF_NAME, request });
      await request.dispose();
    },
    { scope: "worker", timeout: 120_000 },
  ],
});
