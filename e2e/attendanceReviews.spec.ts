import { type Page, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

import type { AttendanceShift } from "@/types/attendance";

import { confirmDialog, openDialog, openFromRow } from "./dialogs";
import { openPending, pendingItemOf } from "./pages";
import {
  addDays,
  at,
  json,
  newStaffPage,
  restDaysAwayFromToday,
  rosterSunday,
  saveEmployee,
  test,
  today,
} from "./staff";

const openReviews = (page: Page, slug: string) =>
  page.goto(`/en/attendance/pending/requests?organization=${slug}`);

// 提示文字在按鈕外層，停用時才看得到原因
const actionOf = (page: Page, email: string, title: string) =>
  page
    .getByRole("row")
    .filter({ hasText: email })
    .getByLabel(title, { exact: true })
    .getByRole("button");

const correctionOf = (shift: AttendanceShift, date: string, to: string) => ({
  correctedEvents: [
    { action: "clockIn", occurredAt: at(date, "09:00") },
    { action: "clockOut", occurredAt: at(date, to) },
  ],
  endsAt: at(date, to),
  kind: "correction",
  reason: "E2E",
  shiftId: shift.id,
  startsAt: at(date, "09:00"),
});

test("a correction waits for another manager, who rejects it with a reason", async ({
  attendance,
  browser,
  employee,
  page,
  store,
}) => {
  test.slow();

  const yesterday = addDays(today(), -1);
  const [shift] = await attendance.createShifts([
    { date: yesterday, employeeId: employee.id },
  ]);
  const staffPage = await newStaffPage(browser, employee);

  await test.step("the employee asks for a correction", async () => {
    await staffPage.goto(
      `/en/attendance/mine/shifts?organization=${store.slug}`,
    );
    const dialog = await openDialog(staffPage, "Correct punches", "Correction");
    // 打卡時間預設是排定的上下班時間
    await dialog.getByRole("textbox", { name: "Reason" }).fill("Forgot");
    await dialog.getByRole("button", { name: "Submit request" }).click();
    await expect(dialog).toBeHidden();

    expect(await attendance.requests()).toMatchObject([
      {
        employeeId: employee.id,
        kind: "correction",
        reason: "Forgot",
        shiftId: shift.id,
        status: "pending",
      },
    ]);
  });

  await test.step("but cannot review their own request", async () => {
    await openReviews(staffPage, store.slug);
    const own = actionOf(
      staffPage,
      employee.email,
      "Another manager must review your request.",
    );
    await expect(own).toHaveCount(2);
    await expect(own.nth(0)).toBeDisabled();
    await expect(own.nth(1)).toBeDisabled();
  });

  await test.step("the owner sees it waiting and rejects it", async () => {
    // 通知信裡的舊網址會轉過來
    await page.goto(
      `/en/attendance/schedule/reviews?organization=${store.slug}`,
    );
    await expect(page).toHaveURL(/\/attendance\/pending\?/);
    const item = pendingItemOf(
      page,
      "Leave, swaps, overtime and corrections",
      employee.name,
    );
    const dialog = await openFromRow(page, item, "Reject");
    await expect(dialog.getByText("Forgot")).toBeVisible();
    await dialog.getByRole("button", { name: "Reject" }).click();
    // 沒寫原因不能駁回
    const reason = dialog.getByRole("textbox", { name: "Review reason" });
    await expect(reason).toHaveAttribute("aria-invalid", "true");
    await reason.fill("No record at the store");
    await dialog.getByRole("button", { name: "Reject" }).click();

    await expect(
      page.getByText(`Rejected ${employee.name}'s Correction request`),
    ).toBeVisible();
    await expect(item).toHaveCount(0);
    expect(await attendance.requests()).toMatchObject([
      { reviewReason: "No record at the store", status: "rejected" },
    ]);
  });

  await test.step("the employee sees the reason", async () => {
    await staffPage.goto(
      `/en/attendance/mine/requests?organization=${store.slug}`,
    );
    await expect(staffPage.getByText("No record at the store")).toBeVisible();
    await staffPage.context().close();
  });

  await test.step("the change history names the reviewer", async () => {
    const [request] = await attendance.requests();
    await page.goto(
      `/en/attendance/pending/requests/${request.id}/audit-logs?organization=${store.slug}`,
    );
    await expect(
      page.getByRole("gridcell", { name: "Reviewed", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("gridcell", { name: "Created", exact: true }),
    ).toBeVisible();
  });
});

test("an employee asks to cancel approved overtime and a manager approves it", async ({
  attendance,
  browser,
  employee,
  page,
  store,
}) => {
  test.slow();

  const monday = addDays(rosterSunday(), 1);
  const [shift] = await attendance.createShifts([
    { date: monday, employeeId: employee.id },
  ]);
  const { id } = await json<{ id: string }>(
    await employee.request.post(`${attendance.url}/requests`, {
      data: {
        endsAt: at(monday, "19:00"),
        kind: "overtime",
        reason: "E2E",
        shiftId: shift.id,
        startsAt: at(monday, "18:00"),
      },
    }),
  );
  await json(
    await page.request.patch(`${attendance.url}/requests/${id}/review`, {
      data: { status: "approved" },
    }),
  );

  const staffPage = await newStaffPage(browser, employee);
  await staffPage.goto(
    `/en/attendance/mine/requests?organization=${store.slug}`,
  );
  await openDialog(staffPage, "Request overtime cancellation");
  await confirmDialog(
    staffPage,
    "Request overtime cancellation",
    "Request overtime cancellation",
  );
  await expect(staffPage.getByText("Cancellation pending")).toBeVisible();
  await staffPage.context().close();

  await openReviews(page, store.slug);
  const dialog = await openFromRow(
    page,
    page.getByRole("row").filter({ hasText: employee.email }),
    "Approve cancellation",
  );
  await dialog.getByRole("button", { name: "Approve" }).click();
  await expect(dialog).toBeHidden();

  expect(await attendance.requests()).toMatchObject([
    { kind: "overtime", status: "cancelled" },
  ]);
});

test("a manager proposes revoking approved overtime and it is cancelled once the employee agrees", async ({
  attendance,
  browser,
  employee,
  page,
  store,
}) => {
  test.slow();

  const monday = addDays(rosterSunday(), 1);
  const [shift] = await attendance.createShifts([
    { date: monday, employeeId: employee.id },
  ]);
  const { id } = await json<{ id: string }>(
    await employee.request.post(`${attendance.url}/requests`, {
      data: {
        endsAt: at(monday, "19:00"),
        kind: "overtime",
        reason: "E2E",
        shiftId: shift.id,
        startsAt: at(monday, "18:00"),
      },
    }),
  );
  await json(
    await page.request.patch(`${attendance.url}/requests/${id}/review`, {
      data: { status: "approved" },
    }),
  );

  await openReviews(page, store.slug);
  const row = page.getByRole("row").filter({ hasText: employee.email });
  const dialog = await openFromRow(page, row, "Propose revoking overtime");
  await dialog.getByRole("button", { name: "Save" }).click();
  // 沒寫原因不能提出
  const reason = dialog.getByRole("textbox", { name: "Reason for revoking" });
  await expect(reason).toHaveAttribute("aria-invalid", "true");
  await reason.fill("Booking cancelled");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  await expect(row.getByText("Waiting for employee to agree")).toBeVisible();
  expect(await attendance.requests()).toMatchObject([
    { revocationStatus: "pending", status: "approved" },
  ]);

  const staffPage = await newStaffPage(browser, employee);
  await staffPage.goto(
    `/en/attendance/mine/requests?organization=${store.slug}`,
  );
  await expect(
    staffPage.getByRole("list", { name: "Waiting for your reply" }),
  ).toBeVisible();
  const reply = await openDialog(staffPage, "Agree to revoke");
  await expect(
    reply.getByText("Reason for revoking: Booking cancelled"),
  ).toBeVisible();
  await confirmDialog(staffPage, "Agree to revoke");
  await expect(staffPage.getByText("Employee agreed to revoke")).toBeVisible();
  await staffPage.context().close();

  expect(await attendance.requests()).toMatchObject([
    { revocationStatus: "approved", status: "cancelled" },
  ]);

  // 異動紀錄要寫清楚是員工同意撤銷，不是加班被核准
  await page.goto(
    `/en/attendance/pending/requests/${id}/audit-logs?organization=${store.slug}`,
  );
  await expect(page.getByText("Employee agreed to revoke")).toBeVisible();
});

test("approves several requests at once and finds them in the history", async ({
  attendance,
  employee,
  page,
  store,
}) => {
  test.slow();

  const yesterday = addDays(today(), -1);
  const monday = addDays(rosterSunday(), 1);
  const tuesday = addDays(monday, 1);
  const [worked, , overtime] = await attendance.createShifts([
    { date: yesterday, employeeId: employee.id },
    { date: monday, employeeId: employee.id },
    { date: tuesday, employeeId: employee.id },
  ]);
  const { data: leaveTypes } = await json<{
    data: { id: string; statutoryKind: string }[];
  }>(
    await employee.request.get(`${attendance.url}/leave-types`, {
      params: { limit: 100 },
    }),
  );
  for (const data of [
    correctionOf(worked, yesterday, "18:00"),
    {
      endsAt: at(monday, "18:00"),
      kind: "leave",
      leaveTypeId: leaveTypes.find(
        ({ statutoryKind }) => statutoryKind === "personal",
      )?.id,
      reason: "E2E",
      startsAt: at(monday, "09:00"),
    },
    {
      endsAt: at(tuesday, "19:00"),
      kind: "overtime",
      reason: "E2E",
      shiftId: overtime.id,
      startsAt: at(tuesday, "18:00"),
    },
  ])
    await json(
      await employee.request.post(`${attendance.url}/requests`, { data }),
    );

  await openReviews(page, store.slug);
  const approve = page.getByRole("button", { name: "Approve selected (3)" });
  await expect(async () => {
    await page.getByRole("checkbox", { name: "Select all rows" }).check();
    await expect(approve).toBeEnabled({ timeout: 1_000 });
  }).toPass();
  const dialog = await openDialog(page, "Approve selected (3)");
  await dialog.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByText("Processed 3 items")).toBeVisible();

  const requests = await attendance.requests();
  expect(
    requests.map(({ kind, status }) => `${kind} ${status}`).sort(),
  ).toEqual(["correction approved", "leave approved", "overtime approved"]);
  expect(await attendance.shifts()).toContainEqual(
    expect.objectContaining({ id: worked.id, state: "completed" }),
  );

  const rows = page.getByRole("row").filter({ hasText: employee.email });
  await expect(rows).toHaveCount(3);
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page
    .getByPlaceholder("Please enter your search keywords")
    .fill("Overtime");
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText("Overtime");
});

test("finds missing punches and rejects time worked outside the schedule", async ({
  attendance,
  employee,
  page,
  store,
  storeAdmin,
}) => {
  test.slow();

  // 例假與國定假日沒打卡不算缺勤；種子資料只有元旦是國定假日
  await saveEmployee(
    storeAdmin,
    attendance,
    employee.request,
    restDaysAwayFromToday(),
  );
  const [absentOn, workedOn] = [-1, -2, -3]
    .map((days) => addDays(today(), days))
    .filter((date) => !date.endsWith("-01-01"));
  const [stayedLate, absent] = await attendance.createShifts([
    { date: workedOn, employeeId: employee.id },
    { date: absentOn, employeeId: employee.id },
  ]);
  const { id } = await json<{ id: string }>(
    await employee.request.post(`${attendance.url}/requests`, {
      data: correctionOf(stayedLate, workedOn, "20:00"),
    }),
  );
  await json(
    await storeAdmin.patch(`${attendance.url}/requests/${id}/review`, {
      data: { status: "approved" },
    }),
  );
  expect(await attendance.shifts()).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ absent: true, id: absent.id }),
      expect.objectContaining({
        id: stayedLate.id,
        unreviewedOvertime: [
          {
            endsAt: new Date(at(workedOn, "20:00")).toISOString(),
            startsAt: new Date(at(workedOn, "18:00")).toISOString(),
          },
        ],
      }),
    ]),
  );

  await openPending(page, store.slug);
  await expect(
    pendingItemOf(
      page,
      "Time clocked outside the schedule",
      employee.name,
    ).getByRole("button", { name: "Count as overtime" }),
  ).toBeVisible();

  await page.goto(`/en/attendance/schedule/shifts?organization=${store.slug}`);
  const rows = page.getByRole("row").filter({ hasText: employee.email });
  await expect(rows).toHaveCount(2);
  await expect(page.getByRole("button", { name: "Add shift" })).toBeHidden();

  const incomplete = page.getByRole("button", {
    name: "Incomplete attendance",
  });
  await expect(async () => {
    await incomplete.click();
    await expect(rows).toHaveCount(1, { timeout: 2_000 });
  }).toPass();
  await incomplete.click();
  await expect(rows).toHaveCount(2);

  const dialog = await openFromRow(
    page,
    rows.filter({
      has: page.getByLabel("Reject time outside schedule", { exact: true }),
    }),
    "Reject time outside schedule",
  );
  await expect(dialog.getByText("Scheduled", { exact: true })).toBeVisible();
  await dialog.getByRole("textbox", { name: "Review reason" }).fill("No need");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(
    page.getByText(`Rejected ${employee.name}'s time outside schedule`),
  ).toBeVisible();

  const shifts = await attendance.shifts();
  expect(shifts).toContainEqual(
    expect.objectContaining({ id: stayedLate.id, unreviewedOvertime: [] }),
  );
  expect(await attendance.requests()).toContainEqual(
    expect.objectContaining({ kind: "overtime", status: "rejected" }),
  );
});

test("cancels several shifts at once", async ({
  attendance,
  employee,
  page,
  store,
}) => {
  test.slow();

  const monday = addDays(rosterSunday(), 1);
  const [, , kept] = await attendance.createShifts(
    [monday, addDays(monday, 1), addDays(monday, 2)].map((date) => ({
      date,
      employeeId: employee.id,
    })),
  );

  await page.goto(`/en/attendance/schedule/shifts?organization=${store.slug}`);
  const rows = page.getByRole("row").filter({ hasText: employee.email });
  await expect(rows).toHaveCount(3);
  const cancel = page.getByRole("button", {
    name: "Cancel selected shifts (3)",
  });
  await expect(async () => {
    await page.getByRole("checkbox", { name: "Select all rows" }).check();
    await expect(cancel).toBeEnabled({ timeout: 1_000 });
  }).toPass();
  await page.locator(`[data-id="${kept.id}"]`).getByRole("checkbox").uncheck();
  const dialog = await openDialog(page, "Cancel selected shifts (2)");
  await expect(dialog.getByRole("listitem")).toHaveCount(2);
  await dialog.getByRole("button", { name: "Cancel shift" }).click();
  await expect(page.getByText("Processed 2 items")).toBeVisible();
  await expect(dialog).toBeHidden();

  // API 的清單不含已取消的班次
  expect((await attendance.shifts()).map(({ id }) => id)).toEqual([kept.id]);
});

test("exports each personnel list as CSV", async ({
  employee,
  page,
  store,
}) => {
  test.slow();

  for (const path of [
    "schedule/shifts",
    "pending/holiday-substitutes",
    "settings/employees",
    "leave/balances",
    "leave/cases",
    "pending/parental-returns",
    "leave/annual-leave-notices",
    "payroll/statements/records",
  ])
    await test.step(path, async () => {
      await page.goto(`/en/attendance/${path}?organization=${store.slug}`);
      const csv = page.getByRole("menuitem", { name: "Download as CSV" });
      await expect(async () => {
        if (!(await csv.isVisible()))
          await page
            .getByRole("button", { name: "Export", exact: true })
            .click({ timeout: 1_000 });
        await expect(csv).toBeVisible({ timeout: 1_000 });
      }).toPass();
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        csv.click(),
      ]);
      expect(download.suggestedFilename()).toMatch(/\.csv$/);
      const text = await readFile(await download.path(), "utf8");
      expect(text).toContain("Employee");
      if (path === "settings/employees" || path === "leave/balances")
        expect(text).toContain(employee.email);
    });
});
