import {
  type APIRequestContext,
  type APIResponse,
  test as base,
  expect,
  type Page,
} from "@playwright/test";

import type { AttendanceShift } from "@/types/attendance";

import { storageStateOf } from "./auth";

const API_URL = "http://localhost:3001";
const ATTENDANCE_URL = `${API_URL}/api/organizations/e2e-store/attendance`;

const STORE = { latitude: 25.0427, longitude: 121.5119 };
// 往北約 1.1 公里，超出 100 公尺的打卡範圍
const AWAY = { ...STORE, latitude: STORE.latitude + 0.01 };

const HOUR_MS = 60 * 60 * 1000;

const json = async <T>(response: APIResponse) => {
  expect(response.ok(), await response.text()).toBe(true);

  return (await response.json()) as T;
};

const lastShiftOf = async (employee: APIRequestContext) => {
  const { data } = await json<{ data: AttendanceShift[] }>(
    await employee.get(`${ATTENDANCE_URL}/me/shifts`, {
      params: { limit: 1, sortBy: "endsAt", sortDirection: "desc" },
    }),
  );

  return data.at(0);
};

// 同時只能有一班在上班中，重跑前先收掉上一輪沒走完的班次
const closeOpenShifts = async (
  owner: APIRequestContext,
  employee: APIRequestContext,
) => {
  const shifts = await json<AttendanceShift[]>(
    await employee.get(`${ATTENDANCE_URL}/me/shifts/punchable`),
  );
  for (const { id, state } of shifts)
    if (state === "working")
      await json(
        await employee.post(`${ATTENDANCE_URL}/punch`, {
          data: {
            ...STORE,
            accuracy: 10,
            action: "clockOut",
            idempotencyKey: crypto.randomUUID(),
            locatedAt: new Date().toISOString(),
            shiftId: id,
          },
        }),
      );
    else
      await json(
        await owner.patch(`${ATTENDANCE_URL}/shifts/${id}/cancel`, {
          data: { irreversible: true, reason: "E2E" },
        }),
      );
};

const test = base.extend<{ owner: APIRequestContext }>({
  owner: async ({ playwright }, provide) => {
    const owner = await playwright.request.newContext({
      storageState: storageStateOf("OWNER"),
    });
    await provide(owner);
    await owner.dispose();
  },
  // 兩個 project 會同時跑，各用一位員工才不會搶同一班
  storageState: ({ isMobile }, provide) =>
    provide(storageStateOf(isMobile ? "ADMIN" : "MEMBER")),
});

test.use({ permissions: ["geolocation"] });

const punch = async (
  page: Page,
  action: "Clock in" | "Clock out",
  place: typeof STORE,
) => {
  // 模擬的定位時間固定在設定的當下，超過一分鐘後端會當成過期
  await page.context().setGeolocation({ ...place, accuracy: 10 });
  await page.getByRole("button", { name: action, exact: true }).click();
};

test("an employee clocks in and out at the store, but not away from it", async ({
  owner,
  page,
}) => {
  const employee = page.request;

  const { user } = await json<{ user: { id: string } }>(
    await employee.get(`${API_URL}/api/auth/get-session`),
  );
  await json(
    await owner.put(`${ATTENDANCE_URL}/settings`, {
      data: {
        ...STORE,
        allowedIps: ["127.0.0.1", "::1"],
        graceMinutes: 0,
        overtimeExtensionPeriods: [],
        paydayNextMonth: false,
        radiusMeters: 100,
      },
    }),
  );
  const { id: employeeId } = await json<{ id: string }>(
    await owner.put(`${ATTENDANCE_URL}/employees`, {
      data: {
        birthDate: "1995-01-01",
        childcareReductionPeriods: [],
        hiredAt: "2026-01-01T00:00:00+08:00",
        indigenousHolidays: [],
        legalStatus: "national",
        nursingPeriods: [],
        pregnancyPeriods: [],
        studentVacations: [],
        userId: user.id,
        workPermits: [],
      },
    }),
  );

  await closeOpenShifts(owner, employee);
  const previous = await lastShiftOf(employee);
  const startsAt = Math.max(
    Date.now(),
    previous ? Date.parse(previous.endsAt) : 0,
  );
  const [shift] = await json<{ id: string }[]>(
    await owner.post(`${ATTENDANCE_URL}/shifts`, {
      data: {
        shifts: [
          {
            dayKind: "workday",
            employeeId,
            endsAt: new Date(startsAt + HOUR_MS).toISOString(),
            startsAt: new Date(startsAt).toISOString(),
          },
        ],
      },
    }),
  );
  // 別的測試可能正好發布了守則或全門市公告，打卡後會跳出提醒
  const reminder = page.getByRole("dialog", {
    name: "You have unread announcements",
  });
  await page.addLocatorHandler(reminder, () =>
    reminder.getByRole("button", { name: "Close" }).last().click(),
  );
  const row = page
    .getByRole("list", { name: "Shifts from today" })
    .getByRole("listitem")
    .last();

  await Promise.all([
    // 水合完成後 SWR 才會重新抓班次，在那之前按打卡不會有反應
    page.waitForResponse(`${ATTENDANCE_URL}/me/shifts/punchable`),
    page.goto("/en/attendance/mine/shifts?organization=e2e-store"),
  ]);
  await expect(row).toContainText("Not clocked in");

  await test.step("refuses to clock in away from the store", async () => {
    await punch(page, "Clock in", AWAY);

    await expect(
      page.getByText(
        "The location is stale, inaccurate or outside the store radius.",
      ),
    ).toBeVisible();
    await expect(row).toContainText("Not clocked in");
    expect(await lastShiftOf(employee)).toMatchObject({
      events: [],
      id: shift.id,
      state: "scheduled",
    });
  });

  await test.step("clocks in at the store", async () => {
    const before = Date.now();
    await punch(page, "Clock in", STORE);

    await expect(page.getByText("Clock in recorded")).toBeVisible();
    await expect(row).toContainText("Working");
    const recorded = await lastShiftOf(employee);
    expect(recorded).toMatchObject({
      clockOutAt: null,
      events: [{ action: "clockIn" }],
      id: shift.id,
      state: "working",
    });
    const clockedInAt = Date.parse(recorded!.clockInAt!);
    expect(clockedInAt).toBeGreaterThanOrEqual(before);
    expect(clockedInAt).toBeLessThanOrEqual(Date.now());
  });

  await test.step("clocks out from the dashboard", async () => {
    await Promise.all([
      page.waitForResponse(`${ATTENDANCE_URL}/me/shifts/punchable`),
      page.goto("/en/dashboard?organization=e2e-store"),
    ]);
    const before = Date.now();
    await punch(page, "Clock out", STORE);

    await expect(page.getByText("Clock out recorded")).toBeVisible();
    await page
      .getByRole("dialog", { name: "Anything to hand over?" })
      .getByRole("button", { name: "Nothing to add" })
      .click();
    await expect(
      page.getByText("No shifts are open for punching right now."),
    ).toBeVisible();
    await page.getByRole("link", { name: "Next shift" }).click();
    await expect(row).toContainText("Clocked out");
    await expect(row).toContainText("Left early");
    const recorded = await lastShiftOf(employee);
    expect(recorded).toMatchObject({
      early: true,
      events: [{ action: "clockIn" }, { action: "clockOut" }],
      id: shift.id,
      state: "completed",
    });
    const clockedOutAt = Date.parse(recorded!.clockOutAt!);
    expect(clockedOutAt).toBeGreaterThanOrEqual(before);
    expect(clockedOutAt).toBeLessThanOrEqual(Date.now());
  });
});
