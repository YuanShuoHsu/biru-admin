import { type APIRequestContext, type Page, expect } from "@playwright/test";

import type {
  AttendanceMember,
  AttendanceShift,
  AttendanceStaffingForecast,
} from "@/types/attendance";

import { postAuth } from "./accounts";
import { confirmDialog, fillDate, fillTime, openDialog } from "./dialogs";
import {
  addDays,
  at,
  dateDigits,
  json,
  newStaffPage,
  rosterSunday,
  saveEmployee,
  test,
  today,
  weekdayOf,
} from "./staff";

const activeOf = (shifts: AttendanceShift[]) =>
  shifts
    .filter(({ status }) => status !== "cancelled")
    .map(({ employeeId, endsAt, startsAt }) => ({
      employeeId,
      endsAt: new Date(endsAt).toISOString(),
      startsAt: new Date(startsAt).toISOString(),
    }))
    .sort((a, b) =>
      `${a.startsAt}${a.employeeId}`.localeCompare(
        `${b.startsAt}${b.employeeId}`,
      ),
    );

const shiftOn = (
  employeeId: string,
  date: string,
  from = "09:00",
  to = "18:00",
) => ({
  employeeId,
  endsAt: new Date(at(date, to)).toISOString(),
  startsAt: new Date(at(date, from)).toISOString(),
});

const openRoster = (page: Page, slug: string, date: string) =>
  page.goto(
    `/en/attendance/schedule/calendar?date=${date}&organization=${slug}&view=week`,
  );

// 欄位太窄時週曆只顯示姓名、不顯示時間，時間以存下的班次為準；上方的整日列是例假和休息日
const eventOf = (page: Page, name: string) =>
  page
    .locator(".MuiEventCalendar-timeGridEvent")
    .filter({ has: page.getByText(new RegExp(`^${name}( ·| \\d|$)`)) });

// 沒有有效健檢或衛生訓練的人，排班時會提醒
const qualify = async (
  storeAdmin: APIRequestContext,
  url: string,
  employeeId: string,
) => {
  const yesterday = addDays(today(), -1);
  await json(
    await storeAdmin.post(`${url}/employees/${employeeId}/health-checks`, {
      data: { checkedOn: yesterday },
    }),
  );
  await json(
    await storeAdmin.post(`${url}/employees/${employeeId}/hygiene-trainings`, {
      data: {
        category: "newHire",
        course: "E2E",
        minutes: 480,
        provider: "E2E",
        trainedOn: yesterday,
      },
    }),
  );
};

// 有成員的團隊在營業時間每小時至少要一人
const staffTeam = async (
  storeAdmin: APIRequestContext,
  url: string,
  organizationId: string,
  email: string,
) => {
  const team = await json<{ id: string }>(
    await postAuth(storeAdmin, "organization/create-team", {
      name: "Counter",
      organizationId,
    }),
  );
  const { data: members } = await json<{ data: AttendanceMember[] }>(
    await storeAdmin.get(`${url}/members`),
  );
  await json(
    await postAuth(storeAdmin, "organization/add-team-member", {
      teamId: team.id,
      userId: members.find((member) => member.email === email)?.userId,
    }),
  );
};

// https://playwright.dev/docs/api/class-page#page-unroute-all
test.afterEach(({ page }) => page.unrouteAll({ behavior: "ignoreErrors" }));

test("adds, edits and deletes shift types", async ({
  attendance,
  page,
  store,
  storeAdmin,
}) => {
  test.slow();

  const shiftTypes = async () =>
    (
      await json<{
        data: {
          endTime: string;
          id: string;
          name: string;
          startTime: string;
        }[];
      }>(await storeAdmin.get(`${attendance.url}/shift-types`))
    ).data;

  await page.goto(
    `/en/attendance/schedule/shift-types?organization=${store.slug}`,
  );
  const adding = await openDialog(page, "Add shift type");
  await adding.getByRole("textbox", { name: "Name" }).fill("Evening");
  await fillTime(page, adding, "Start time", "1800");
  await fillTime(page, adding, "End time", "0200");
  await expect(adding.getByText("02:00 (next day)")).toBeVisible();
  await adding.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText('Added "Evening"')).toBeVisible();
  expect(await shiftTypes()).toMatchObject([
    { endTime: "02:00", name: "Evening", startTime: "18:00" },
  ]);

  const editing = await openDialog(page, "Edit shift type");
  await editing.getByRole("textbox", { name: "Name" }).fill("Late");
  await fillTime(page, editing, "End time", "2300");
  await editing.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText('Updated "Late"')).toBeVisible();
  await expect(editing).toBeHidden();
  const [late] = await shiftTypes();
  expect(late).toMatchObject({
    endTime: "23:00",
    name: "Late",
    startTime: "18:00",
  });

  // 編輯途中別人改了時間，只改名稱儲存後要留著
  const renaming = await openDialog(page, "Edit shift type");
  await json(
    await storeAdmin.patch(`${attendance.url}/shift-types/${late.id}`, {
      data: { endTime: "22:00", startTime: "17:00" },
    }),
  );
  await renaming.getByRole("textbox", { name: "Name" }).fill("Night");
  await renaming.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText('Updated "Night"')).toBeVisible();
  expect(await shiftTypes()).toMatchObject([
    { endTime: "22:00", name: "Night", startTime: "17:00" },
  ]);

  await openDialog(page, "Delete shift type");
  await confirmDialog(page, "Delete shift type");
  await expect(page.getByText('Deleted "Night"')).toBeVisible();
  expect(await shiftTypes()).toEqual([]);
});

test("rosters two people weekly from a shift type and warns about missing hygiene records", async ({
  attendance,
  employee,
  page,
  store,
  storeAdmin,
}) => {
  test.slow();

  const ownerId = await saveEmployee(storeAdmin, attendance, storeAdmin);
  await qualify(storeAdmin, attendance.url, ownerId);
  await json(
    await storeAdmin.post(`${attendance.url}/shift-types`, {
      data: { endTime: "18:00", name: "Day", startTime: "09:00" },
    }),
  );
  const monday = addDays(rosterSunday(), 1);

  await openRoster(page, store.slug, monday);
  const dialog = await openDialog(page, "Add shift");
  await dialog.getByRole("combobox", { name: "Employee" }).click();
  const options = page.getByRole("option");
  await expect(options).toHaveCount(2);
  await options.nth(0).click();
  await options.nth(1).click();
  await page.keyboard.press("Escape");
  await expect(options).toHaveCount(0);
  // 店主的紀錄齊全，只提醒店長
  await expect(dialog.getByRole("alert")).toContainText(
    `training hours: ${employee.name}.`,
  );

  await fillDate(page, dialog, "Start time", `${dateDigits(monday)}1000`);
  await dialog.getByRole("button", { name: "Day 09:00–18:00" }).click();
  await dialog.getByRole("textbox", { name: "Weekly occurrences" }).fill("2");
  await dialog.getByRole("button", { name: "Save" }).click();

  await expect(page.getByText(/^Added 4 shifts for/)).toBeVisible();
  await expect(eventOf(page, employee.name)).toBeVisible();
  expect(activeOf(await attendance.shifts())).toEqual(
    [monday, addDays(monday, 7)].flatMap((date) =>
      [ownerId, employee.id].sort().map((id) => shiftOn(id, date)),
    ),
  );
});

test("adds one person's shift on several days from the weekly roster", async ({
  attendance,
  employee,
  page,
  store,
}) => {
  const monday = addDays(rosterSunday(), 1);
  const dates = [monday, addDays(monday, 2), addDays(monday, 3)];
  const dayName = (date: string) => {
    const [, month, day] = date.split("-").map(Number);

    return new RegExp(`(^|\\D)${month}/${day}(\\D|$)`);
  };

  await page.goto(
    `/en/attendance/schedule/calendar?date=${monday}&organization=${store.slug}`,
  );
  const roster = page.getByRole("table", { name: "Weekly roster" });
  const row = roster.getByRole("row").filter({
    has: page.getByRole("rowheader").filter({ hasText: employee.name }),
  });
  const dialog = page.getByRole("dialog", { name: "Add shift" });
  await expect(async () => {
    if (!(await dialog.isVisible()))
      await row
        .getByRole("button", { name: dayName(monday) })
        .click({ timeout: 1_000 });
    await expect(dialog).toBeVisible({ timeout: 1_000 });
  }).toPass();
  // 人和日期帶入點的那一格
  await expect(
    dialog.getByRole("combobox", { name: "Employee" }),
  ).toContainText(employee.name);
  const days = dialog.getByRole("group", { name: "Days" });
  await expect(
    days.getByRole("button", { name: dayName(monday) }),
  ).toHaveAttribute("aria-pressed", "true");
  for (const date of dates.slice(1))
    await days.getByRole("button", { name: dayName(date) }).click();
  await fillTime(page, dialog, "Start time", "0900");
  await fillTime(page, dialog, "End time", "1800");
  await dialog.getByRole("button", { name: "Save" }).click();

  await expect(page.getByText(/^Added 3 shifts for/)).toBeVisible();
  await expect(row.getByRole("button", { name: "09:00–18:00" })).toHaveCount(3);
  expect(activeOf(await attendance.shifts())).toEqual(
    dates.map((date) => shiftOn(employee.id, date)),
  );
});

test("edits a shift from the roster, undoes it, then cancels and restores it", async ({
  attendance,
  employee,
  page,
  store,
  storeAdmin,
}) => {
  test.slow();

  const ownerId = await saveEmployee(storeAdmin, attendance, storeAdmin);
  const monday = addDays(rosterSunday(), 1);
  const original = [shiftOn(employee.id, monday)];
  await attendance.createShifts([{ date: monday, employeeId: employee.id }]);
  const expectShifts = (expected: ReturnType<typeof activeOf>) =>
    expect
      .poll(async () => activeOf(await attendance.shifts()))
      .toEqual(expected);

  await openRoster(page, store.slug, monday);
  const editing = page.getByRole("dialog", { name: "Edit shift" });
  // 平板點班次會先出現工具列，再按編輯
  const edit = page.getByRole("button", { name: /^Edit (event|shift)$/ });
  const openShift = () =>
    expect(async () => {
      if (await edit.isVisible()) await edit.click({ timeout: 1_000 });
      else if (!(await editing.isVisible()))
        await eventOf(page, employee.name).click({ timeout: 1_000 });
      await expect(editing).toBeVisible({ timeout: 1_000 });
    }).toPass();

  await test.step("change the person and the hours", async () => {
    await openShift();
    await editing.getByRole("combobox", { name: "Employee" }).click();
    await page
      .getByRole("option")
      .filter({ hasNotText: employee.email })
      .click();
    await fillTime(page, editing, "Start time", "1000");
    await fillTime(page, editing, "End time", "1700");
    await editing.getByRole("button", { name: "Save" }).click();

    await expect(
      page.getByText(`Updated ${employee.name}'s shift`),
    ).toBeVisible();
    await expect(eventOf(page, "E2E")).toBeVisible();
    await expectShifts([shiftOn(ownerId, monday, "10:00", "17:00")]);
  });

  await test.step("undo the change", async () => {
    await page.getByRole("button", { name: "Undo" }).click();

    await expect(eventOf(page, employee.name)).toBeVisible();
    await expectShifts(original);
  });

  await test.step("cancel the shift", async () => {
    await openShift();
    await editing.getByRole("button", { name: "Cancel shift" }).click();

    await expect(
      page.getByText(`Cancelled ${employee.name}'s shift`),
    ).toBeVisible();
    await expect(eventOf(page, employee.name)).toHaveCount(0);
    await expectShifts([]);
  });

  await test.step("restore it", async () => {
    await page.getByRole("button", { name: "Undo" }).click();

    await expect(
      page.getByText(`Restored ${employee.name}'s shift`),
    ).toBeVisible();
    await expect(eventOf(page, employee.name)).toBeVisible();
    await expectShifts(original);
  });
});

test("refuses a shift that breaks working-hour rules and says whose and when", async ({
  attendance,
  employee,
  page,
  store,
}) => {
  test.slow();

  const monday = addDays(rosterSunday(), 1);

  await openRoster(page, store.slug, monday);
  const dialog = await openDialog(page, "Add shift");
  await dialog.getByRole("combobox", { name: "Employee" }).click();
  await page.getByRole("option").filter({ hasText: employee.email }).click();
  await page.keyboard.press("Escape");
  await fillDate(page, dialog, "Start time", `${dateDigits(monday)}0900`);
  await fillDate(page, dialog, "End time", `${dateDigits(monday)}2300`);
  await dialog.getByRole("textbox", { name: "Weekly occurrences" }).fill("2");

  const reason = `${employee.name} ${monday}: Scheduled hours plus overtime would push the day past 12 working hours.`;
  // 還沒存就先提醒
  await expect(dialog.getByText(reason)).toBeVisible();

  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText(reason)).toHaveCount(2);
  await expect(dialog).toBeVisible();
  expect(await attendance.shifts()).toEqual([]);
});

test("copies a week forward, skips what clashes and undoes the copy", async ({
  attendance,
  employee,
  page,
  store,
}) => {
  test.slow();

  const monday = addDays(rosterSunday(), 1);
  const half = { employeeId: employee.id, from: "09:00", to: "13:00" };
  await attendance.createShifts([
    { ...half, date: monday },
    { ...half, date: addDays(monday, 1) },
    { ...half, date: addDays(monday, 8) },
  ]);
  const before = activeOf(await attendance.shifts());

  await openRoster(page, store.slug, monday);
  const dialog = await openDialog(page, "Copy this week");
  await dialog.getByRole("combobox", { name: "Weeks to copy" }).click();
  await page.getByRole("option", { exact: true, name: "2 weeks" }).click();
  await expect(dialog.getByText("3 shifts will be created")).toBeVisible();
  await expect(dialog.getByText("1 shift will be skipped")).toBeVisible();
  await expect(dialog.getByRole("listitem")).toContainText([
    /E2E staff.*Already scheduled/,
  ]);
  expect(activeOf(await attendance.shifts())).toEqual(before);

  await dialog.getByRole("button", { name: "Create shifts" }).click();
  await expect(page.getByText("Created 3 shifts, skipped 1")).toBeVisible();
  expect(activeOf(await attendance.shifts())).toEqual(
    [0, 1, 7, 8, 14, 15].map((days) =>
      shiftOn(employee.id, addDays(monday, days), "09:00", "13:00"),
    ),
  );

  await page.getByRole("button", { name: "Undo" }).click();
  await expect
    .poll(async () => activeOf(await attendance.shifts()))
    .toEqual(before);
});

test("saves a shift as a draft, fixes the clash and publishes it", async ({
  attendance,
  employee,
  page,
  store,
}) => {
  test.slow();

  const monday = addDays(rosterSunday(), 1);
  const existing = shiftOn(employee.id, monday, "09:00", "13:00");
  await attendance.createShifts([
    { date: monday, employeeId: employee.id, from: "09:00", to: "13:00" },
  ]);
  // 只有一筆時，原因不帶姓名和日期
  const reason = "This shift overlaps an existing schedule.";
  const hint = `Fix this before publishing: ${reason}`;
  const drafts = page
    .locator(".MuiEventCalendar-timeGridEvent")
    .filter({ hasText: `Draft · ${employee.name}` });

  await openRoster(page, store.slug, monday);

  await test.step("save a clashing draft", async () => {
    const adding = await openDialog(page, "Add shift");
    await adding.getByRole("combobox", { name: "Employee" }).click();
    await page.getByRole("option").filter({ hasText: employee.email }).click();
    await page.keyboard.press("Escape");
    await fillDate(page, adding, "Start time", `${dateDigits(monday)}1200`);
    await fillDate(page, adding, "End time", `${dateDigits(monday)}1600`);
    await adding.getByRole("checkbox", { name: /^Save as a draft/ }).check();
    await expect(adding.getByText(hint)).toBeVisible();
    await adding.getByRole("button", { name: "Save" }).click();

    await expect(
      page.getByText(`Added 1 draft for ${employee.name}`),
    ).toBeVisible();
    await expect(drafts).toBeVisible();
    expect(activeOf(await attendance.shifts())).toEqual([existing]);
  });

  await test.step("publishing is refused while it clashes", async () => {
    const publishing = await openDialog(
      page,
      "Publish drafts (1)",
      "Publish drafts",
    );
    await expect(publishing.getByText(hint)).toBeVisible();
    await publishing.getByRole("button", { name: "Publish drafts" }).click();
    await expect(page.getByText(reason, { exact: true })).toBeVisible();
    await publishing.getByRole("button", { name: "Cancel" }).click();
    await expect(publishing).toBeHidden();
    expect(activeOf(await attendance.shifts())).toEqual([existing]);
  });

  await test.step("move the draft and publish it", async () => {
    const editing = page.getByRole("dialog", { name: "Edit draft" });
    const edit = page.getByRole("button", { name: /^Edit (event|shift)$/ });
    await expect(async () => {
      if (await edit.isVisible()) await edit.click({ timeout: 1_000 });
      else if (!(await editing.isVisible()))
        await drafts.click({ timeout: 1_000 });
      await expect(editing).toBeVisible({ timeout: 1_000 });
    }).toPass();
    await fillTime(page, editing, "End time", "1800");
    await fillTime(page, editing, "Start time", "1400");
    await editing.getByRole("button", { name: "Save" }).click();
    await expect(
      page.getByText(`Updated ${employee.name}'s draft`),
    ).toBeVisible();

    const publishing = await openDialog(
      page,
      "Publish drafts (1)",
      "Publish drafts",
    );
    await publishing.getByRole("button", { name: "Publish drafts" }).click();
    await expect(page.getByText("Published 1 shift")).toBeVisible();
    await expect(drafts).toHaveCount(0);
    expect(activeOf(await attendance.shifts())).toEqual([
      existing,
      shiftOn(employee.id, monday, "14:00", "18:00"),
    ]);
  });
});

test("sets and revokes the substitute day for a holiday on a day off", async ({
  attendance,
  employee,
  page,
  store,
  storeAdmin,
}) => {
  test.slow();

  const year = Number(today().slice(0, 4)) + 1;
  const newYear = `${year}-01-01`;
  const dayOff = weekdayOf(newYear);
  await saveEmployee(storeAdmin, attendance, employee.request, {
    regularLeaveWeekday: dayOff,
    restDayWeekday: (dayOff + 1) % 7,
  });
  const [shift] = await attendance.createShifts([
    { date: addDays(newYear, 2), employeeId: employee.id },
    { date: addDays(newYear, 3), employeeId: employee.id },
  ]);
  const substitutes = async () =>
    (
      await json<{ data: { substituteShiftId: string | null }[] }>(
        await storeAdmin.get(`${attendance.url}/holiday-substitutes`, {
          params: { year },
        }),
      )
    ).data.map(({ substituteShiftId }) => substituteShiftId);
  expect(await substitutes()).toEqual([null]);

  await page.goto(
    `/en/attendance/pending/holiday-substitutes?organization=${store.slug}&year=${year}`,
  );
  await test.step("set", async () => {
    const dialog = await openDialog(page, "Set substitute day");
    // 預選假日後最近的一班
    await expect(
      dialog.getByRole("combobox", { name: "Workday shift to give off" }),
    ).toContainText("09:00");
    await dialog.getByRole("button", { name: "Save" }).click();

    await expect(
      page.getByText(new RegExp(`^Set ${employee.name}'s substitute day for`)),
    ).toBeVisible();
    expect(await substitutes()).toEqual([shift.id]);
  });

  await test.step("revoke", async () => {
    await openDialog(page, "Revoke substitute day");
    await confirmDialog(page, "Revoke substitute day");

    await expect(
      page.getByText(
        new RegExp(`^Revoked ${employee.name}'s substitute day for`),
      ),
    ).toBeVisible();
    expect(await substitutes()).toEqual([null]);
  });
});

test("staff enter when they can work and the manager sees it", async ({
  attendance,
  browser,
  employee,
  page,
  store,
}) => {
  test.slow();

  const dayOff = addDays(today(), 14);
  const staffPage = await newStaffPage(browser, employee);
  await staffPage.goto(`/en/attendance/mine/shifts?organization=${store.slug}`);
  const dialog = await openDialog(staffPage, "Edit availability");
  await dialog.getByRole("button", { name: "Mo", exact: true }).click();
  await dialog.getByRole("button", { name: "We", exact: true }).click();
  const hours = dialog.getByRole("spinbutton", { name: "Hours" });
  await hours.nth(0).click();
  await staffPage.keyboard.type("0900");
  await hours.nth(1).click();
  await staffPage.keyboard.type("1700");
  await dialog.getByRole("button", { name: "Add one-day exception" }).click();
  await fillDate(staffPage, dialog, "Date", dateDigits(dayOff));
  await expect(
    dialog.getByRole("switch", { name: "Unavailable all day" }),
  ).toBeChecked();
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(staffPage.getByText("Updated availability")).toBeVisible();
  await staffPage.context().close();

  const saved = await json<{
    exceptions: { date: string; startTime: string | null }[];
    weekly: { endTime: string; startTime: string }[];
  }>(await employee.request.get(`${attendance.url}/me/availability`));
  expect(saved.exceptions).toMatchObject([{ date: dayOff, startTime: null }]);
  expect(saved.weekly).toMatchObject([
    { endTime: "17:00", startTime: "09:00" },
    { endTime: "17:00", startTime: "09:00" },
  ]);

  await page.goto(
    `/en/attendance/schedule/availability?organization=${store.slug}`,
  );
  await expect(
    page.getByRole("row").filter({ hasText: employee.email }),
  ).toContainText(/09:00.*17:00/);
});

test("the roster shows how many people a day is short of", async ({
  attendance,
  employee,
  page,
  store,
  storeAdmin,
}) => {
  const monday = addDays(rosterSunday(), 1);
  const tuesday = addDays(monday, 1);
  await json(
    await postAuth(storeAdmin, "organization/update", {
      data: { openingHours: "Mo-Tu 09:00-15:00" },
      organizationId: store.id,
    }),
  );
  await staffTeam(storeAdmin, attendance.url, store.id, employee.email);
  await attendance.createShifts([
    { date: monday, employeeId: employee.id, from: "09:00", to: "13:00" },
  ]);
  // 測試門市沒有近幾週的訂單，星期一的預測單量由回應補上，星期二維持資料不足
  await page.route("**/attendance/staffing-forecast?week=*", async (route) => {
    const response = await route.fetch();
    const { days } = (await response.json()) as AttendanceStaffingForecast;
    await route.fulfill({
      json: {
        days: days.map((day) =>
          day.date === monday
            ? {
                ...day,
                hours: day.hours.map((hour) => ({
                  ...hour,
                  forecastOrders: 12,
                  requiredStaff: 2,
                })),
              }
            : day,
        ),
      },
      response,
    });
  });

  await page.goto(
    `/en/attendance/schedule/calendar?date=${tuesday}&organization=${store.slug}`,
  );
  const shortage = page
    .getByRole("table", { name: "Weekly roster" })
    .getByRole("button", { name: /short$/ });
  await expect(shortage).toHaveText("Up to 2 short");
  await shortage.click();

  const hours = page
    .getByRole("dialog", { name: /^Suggested staffing for/ })
    .getByRole("row");
  // 欄位標題加六個營業小時
  await expect(hours).toHaveCount(7);
  await expect(hours.filter({ hasText: "09:00–10:00" })).toContainText(
    "1 (1 short)",
  );
  await expect(hours.filter({ hasText: "14:00–15:00" })).toContainText(
    "0 (2 short)",
  );
});

test("reminds staff without availability and clears the week's drafts", async ({
  attendance,
  employee,
  page,
  store,
  storeAdmin,
}) => {
  const monday = addDays(rosterSunday(), 1);
  await json(
    await postAuth(storeAdmin, "organization/update", {
      data: { openingHours: "Mo-Tu 09:00-17:00" },
      organizationId: store.id,
    }),
  );
  await staffTeam(storeAdmin, attendance.url, store.id, employee.email);

  await page.goto(
    `/en/attendance/schedule/calendar?date=${monday}&organization=${store.slug}`,
  );
  const generating = await openDialog(page, "Auto-schedule");
  await expect(
    generating.getByRole("alert").filter({ hasText: employee.name }),
  ).toContainText("won't be scheduled");
  await generating.getByRole("button", { name: "Remind them" }).click();
  await expect(
    page.getByText("Reminded 1 employee to add their availability"),
  ).toBeVisible();
  await expect(
    generating.getByRole("button", { name: "Reminded" }),
  ).toBeDisabled();
  await generating.getByRole("button", { name: "Create drafts" }).click();
  await expect(
    page.getByRole("button", { name: "Publish drafts (2)" }),
  ).toBeVisible();

  const clear = "Clear this week's drafts";
  await openDialog(page, clear);
  await confirmDialog(page, clear, clear);
  await expect(page.getByText("Deleted 2 drafts")).toBeVisible();
  await expect(
    page.getByRole("button", { name: /^Publish drafts/ }),
  ).toHaveCount(0);
});

test("auto-schedules a week, marks what no one can cover and publishes the rest", async ({
  attendance,
  employee,
  page,
  store,
  storeAdmin,
}) => {
  test.slow();

  const monday = addDays(rosterSunday(), 1);
  const tuesday = addDays(monday, 1);
  await json(
    await postAuth(storeAdmin, "organization/update", {
      data: { openingHours: "Mo-Tu 09:00-17:00" },
      organizationId: store.id,
    }),
  );
  await staffTeam(storeAdmin, attendance.url, store.id, employee.email);
  await json(
    await employee.request.put(`${attendance.url}/me/availability`, {
      data: {
        exceptions: [],
        weekly: [{ endTime: "24:00", startTime: "09:00", weekday: 1 }],
      },
    }),
  );
  const planned = shiftOn(employee.id, monday, "09:00", "17:00");
  const shortStaffed = page
    .locator(".MuiEventCalendar-timeGridEvent")
    .filter({ hasText: "Draft · Short-staffed · Counter" });

  await openRoster(page, store.slug, monday);

  await test.step("preview and create the drafts", async () => {
    const generating = await openDialog(page, "Auto-schedule");
    await expect(generating.getByText("1 draft will be created")).toBeVisible();
    await expect(
      generating.getByText("No one is available for 1 time slot."),
    ).toBeVisible();
    await generating.getByRole("button", { name: "Create drafts" }).click();

    await expect(
      page.getByText("Created 1 draft, 1 short-staffed slot"),
    ).toBeVisible();
    await expect(shortStaffed).toBeVisible();
    expect(activeOf(await attendance.shifts())).toEqual([]);
  });

  await test.step("publish only the assigned draft", async () => {
    const publishing = await openDialog(
      page,
      "Publish drafts (2)",
      "Publish drafts",
    );
    await publishing
      .getByRole("checkbox", {
        name: "Let employees claim 1 short-staffed time slot",
      })
      .uncheck();
    await publishing.getByRole("button", { name: "Publish drafts" }).click();
    await expect(page.getByText("Published 1 shift")).toBeVisible();
    expect(activeOf(await attendance.shifts())).toEqual([planned]);
    await expect(shortStaffed).toBeVisible();
  });

  await test.step("say when the short-staffed slot has already passed", async () => {
    // https://playwright.dev/docs/clock#test-with-predefined-time
    await page.clock.setSystemTime(
      new Date(`${addDays(tuesday, 1)}T12:00:00+08:00`),
    );
    const publishing = await openDialog(
      page,
      "Publish drafts (1)",
      "Publish drafts",
    );
    await expect(
      publishing.getByText("1 short-staffed time slot has already started"),
    ).toBeVisible();
    await expect(publishing.getByRole("checkbox")).toHaveCount(0);
    await publishing.getByRole("button", { name: "Cancel" }).click();
    await expect(publishing).toBeHidden();
    await page.clock.setSystemTime(new Date());
  });

  await test.step("assign the short-staffed slot", async () => {
    const editing = page.getByRole("dialog", { name: "Edit draft" });
    const edit = page.getByRole("button", { name: /^Edit (event|shift)$/ });
    await expect(async () => {
      if (await edit.isVisible()) await edit.click({ timeout: 1_000 });
      else if (!(await editing.isVisible()))
        await shortStaffed.click({ timeout: 1_000 });
      await expect(editing).toBeVisible({ timeout: 1_000 });
    }).toPass();
    await editing.getByRole("combobox", { name: "Employee" }).click();
    await page.getByRole("option").filter({ hasText: employee.email }).click();
    await editing.getByRole("button", { name: "Save" }).click();

    await expect(
      page.getByText(`Updated ${employee.name}'s draft`),
    ).toBeVisible();
    await expect(shortStaffed).toHaveCount(0);

    const publishing = await openDialog(
      page,
      "Publish drafts (1)",
      "Publish drafts",
    );
    await publishing.getByRole("button", { name: "Publish drafts" }).click();
    await expect(
      page.getByRole("button", { name: /^Publish drafts/ }),
    ).toHaveCount(0);
    expect(activeOf(await attendance.shifts())).toEqual([
      planned,
      shiftOn(employee.id, tuesday, "09:00", "17:00"),
    ]);
  });
});
