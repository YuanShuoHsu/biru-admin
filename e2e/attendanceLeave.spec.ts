import { type APIRequestContext, type Page, expect } from "@playwright/test";

import type {
  AttendanceLeaveBalance,
  AttendanceLeaveCase,
  AttendanceLeaveType,
  AttendanceParentalChild,
} from "@/types/attendance";

import {
  confirmDialog,
  fillDate,
  openDialog,
  openFromRow,
  rowOf,
} from "./dialogs";
import { expandSection, openEmployee, pendingItemOf } from "./pages";
import {
  type AttendanceApi,
  type Employee,
  addDays,
  at,
  dateDigits,
  json,
  newStaffPage,
  rosterSunday,
  saveEmployee,
  test,
  today,
} from "./staff";

const listOf = async <T>(request: APIRequestContext, url: string) =>
  (
    await json<{ data: T[] }>(
      await request.get(url, { params: { limit: 100 } }),
    )
  ).data;

const leaveTypesOf = (request: APIRequestContext, url: string) =>
  listOf<AttendanceLeaveType>(request, `${url}/leave-types`);

const open = (page: Page, path: string, slug: string) =>
  page.goto(`/en/attendance/${path}?organization=${slug}`);

const startOfDay = (date: string) => new Date(at(date, "00:00")).toISOString();

// 有一位子女、店主已核給 90 天育兒留停的員工
const grantParentalLeave = async (
  storeAdmin: APIRequestContext,
  attendance: AttendanceApi,
  { id, request }: Employee,
  start: string,
) => {
  const { url } = attendance;
  await saveEmployee(storeAdmin, attendance, request, {
    hiredAt: at(addDays(today(), -800), "00:00"),
  });
  const leaveTypeId = (await leaveTypesOf(storeAdmin, url)).find(
    ({ statutoryKind }) => statutoryKind === "parental",
  )!.id;
  const child = await json<{ id: string }>(
    await storeAdmin.post(`${url}/children`, {
      data: {
        birthDate: at(addDays(today(), -100), "00:00"),
        employeeId: id,
        label: "First",
        reference: "First",
      },
    }),
  );
  const leaveCase = await json<{ id: string }>(
    await storeAdmin.post(`${url}/leave-cases`, {
      data: {
        childId: child.id,
        employeeId: id,
        endsAt: at(addDays(start, 90), "00:00"),
        leaveTypeId,
        reason: "E2E",
        startsAt: at(start, "00:00"),
      },
    }),
  );

  return { leaveCase, leaveTypeId };
};

test("adds, edits and deletes a store leave policy", async ({
  attendance,
  page,
  store,
  storeAdmin,
}) => {
  test.slow();

  const saved = async () =>
    (await leaveTypesOf(storeAdmin, attendance.url)).filter(
      ({ statutoryKind }) => statutoryKind === "custom",
    );

  await open(page, "leave/leave-types", store.slug);
  const adding = await openDialog(page, "Add leave policy");
  await adding.getByRole("textbox", { name: "Name" }).fill("Birthday");
  await adding.getByRole("textbox", { name: "Paid percentage (%)" }).fill("50");
  await adding.getByRole("checkbox", { name: "Balance required" }).check();
  await adding.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Leave policy Birthday created")).toBeVisible();
  expect(await saved()).toMatchObject([
    { enabled: true, name: "Birthday", paidPercent: 50, requiresBalance: true },
  ]);

  // 一頁只列十種，新加的不一定在第一頁
  await page.goto(
    `/en/attendance/leave/leave-types?organization=${store.slug}&quickFilterValue=Birthday`,
  );
  const row = rowOf(page, "Birthday");
  const editing = await openFromRow(page, row, "Edit leave policy");
  // 編輯途中別人改了另一欄，儲存後要留著
  const [{ id }] = await saved();
  await json(
    await storeAdmin.patch(`${attendance.url}/leave-types/${id}`, {
      data: { requiresBalance: false },
    }),
  );
  await editing
    .getByRole("textbox", { name: "Paid percentage (%)" })
    .fill("100");
  await editing.getByRole("checkbox", { name: "Enabled" }).uncheck();
  await editing.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Leave policy Birthday updated")).toBeVisible();
  expect(await saved()).toMatchObject([
    { enabled: false, paidPercent: 100, requiresBalance: false },
  ]);

  await openFromRow(page, row, "Delete leave policy");
  await confirmDialog(page, "Delete leave policy");
  await expect(page.getByText("Leave policy Birthday deleted")).toBeVisible();
  expect(await saved()).toEqual([]);
});

test("pays a statutory leave above the law, never below it", async ({
  attendance,
  page,
  store,
  storeAdmin,
}) => {
  const sick = async () =>
    (await leaveTypesOf(storeAdmin, attendance.url)).find(
      ({ statutoryKind }) => statutoryKind === "sick",
    )!;
  const { id, name, statutoryPaidPercent } = await sick();
  expect(statutoryPaidPercent).toBe(50);

  await page.goto(
    `/en/attendance/leave/leave-types?organization=${store.slug}&filterField=name&filterOperator=equals&filterValue=${encodeURIComponent(name)}`,
  );
  const dialog = await openFromRow(
    page,
    rowOf(page, "Sick leave"),
    "Edit leave policy",
  );
  await expect(
    dialog.getByText("Statutory paid percentage: 50%"),
  ).toBeVisible();
  await dialog.getByRole("checkbox", { name: "Above statutory" }).check();
  await dialog.getByRole("textbox", { name: "Paid percentage (%)" }).fill("80");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  expect((await sick()).paidPercent).toBe(80);

  const refused = await storeAdmin.patch(
    `${attendance.url}/leave-types/${id}`,
    { data: { enabled: true, name, paidPercent: 40 } },
  );
  expect(refused.status()).toBe(400);
  expect((await sick()).paidPercent).toBe(80);
});

test("grants a leave balance and carries annual leave over, visible to the employee", async ({
  attendance,
  browser,
  employee,
  page,
  store,
  storeAdmin,
}) => {
  test.slow();

  // 滿半年才有特休
  await saveEmployee(storeAdmin, attendance, employee.request, {
    hiredAt: at(addDays(today(), -800), "00:00"),
  });
  await json(
    await storeAdmin.post(`${attendance.url}/leave-types`, {
      data: {
        enabled: true,
        name: "Birthday",
        paidPercent: 100,
        requiresBalance: true,
      },
    }),
  );
  const balancesOf = async (kind: string) =>
    (
      await listOf<AttendanceLeaveBalance>(
        storeAdmin,
        `${attendance.url}/leave-balances`,
      )
    ).filter(({ leaveTypeStatutoryKind }) => leaveTypeStatutoryKind === kind);
  const year = Number(today().slice(0, 4));

  await open(page, "leave/balances", store.slug);

  await test.step("grant", async () => {
    const dialog = await openDialog(page, "Add leave balance");
    await dialog.getByRole("combobox", { name: "Employee" }).click();
    await page.getByRole("option").filter({ hasText: employee.email }).click();
    await dialog.getByRole("combobox", { name: "Leave type" }).click();
    await page.getByRole("option", { name: "Birthday" }).click();
    await dialog.getByRole("textbox", { name: "Granted hours" }).fill("8");
    await dialog.getByRole("textbox", { name: "Granted minutes" }).fill("30");
    await dialog.getByRole("button", { name: "Save" }).click();

    await expect(
      page.getByText(`Set ${employee.name}'s Birthday balance for ${year}`),
    ).toBeVisible();
    expect(await balancesOf("custom")).toMatchObject([
      { employeeId: employee.id, grantedMinutes: 510, year },
    ]);
  });

  await test.step("edit", async () => {
    const dialog = await openFromRow(
      page,
      page.getByRole("row"),
      "Edit leave balance",
    );
    await dialog.getByRole("textbox", { name: "Granted hours" }).fill("16");
    await dialog.getByRole("textbox", { name: "Granted minutes" }).fill("0");
    await dialog.getByRole("button", { name: "Save" }).click();

    await expect(dialog).toBeHidden();
    expect(await balancesOf("custom")).toMatchObject([{ grantedMinutes: 960 }]);
  });

  await test.step("the summary lists everyone in one row", async () => {
    await open(page, "leave/employees", store.slug);
    const row = page.getByRole("row").filter({ hasText: employee.email });
    await expect(row).toHaveCount(1);
    await expect(row).toContainText("Birthday 16 hrs");
    await expect(row.getByRole("link", { name: employee.name })).toBeVisible();
    await page.getByRole("link", { name: "Leave balances" }).click();
    await expect(
      page.getByRole("tab", { name: "Staff leave", exact: true }),
    ).toHaveAttribute("aria-selected", "true");
  });

  await test.step("carry over and take it back", async () => {
    const dialog = await openFromRow(
      page,
      page.getByRole("row"),
      "Record deferral agreement",
    );
    await dialog
      .getByRole("textbox", { name: "Agreement details" })
      .fill("Agreed");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(
      page.getByText(`Recorded ${employee.name}'s deferral agreement`),
    ).toBeVisible();
    expect(await balancesOf("annual")).toMatchObject([
      { annualLeaveDeferralId: expect.any(String) },
    ]);

    await openFromRow(page, page.getByRole("row"), "Revoke deferral agreement");
    await confirmDialog(page, "Revoke deferral agreement");
    await expect(
      page.getByText(`Revoked ${employee.name}'s deferral agreement`),
    ).toBeVisible();
    expect(await balancesOf("annual")).toMatchObject([
      { annualLeaveDeferralId: null },
    ]);
  });

  await test.step("the employee sees their own", async () => {
    const staffPage = await newStaffPage(browser, employee);
    // 通知信裡的舊網址
    await open(staffPage, "mine/leave", store.slug);
    await expect(staffPage).toHaveURL(
      `/en/attendance/mine/requests?organization=${store.slug}`,
    );
    await staffPage.getByRole("button", { name: "Show more" }).first().click();
    await expect(
      staffPage
        .getByRole("list", { name: "Leave you can take" })
        .getByText("Birthday", { exact: true }),
    ).toBeVisible();
    await expandSection(staffPage, "Annual leave notices");
    await staffPage
      .getByRole("listitem")
      .filter({ hasText: "Leave year in progress" })
      .getByRole("button", { name: "View notice" })
      .click();
    const notice = staffPage.getByRole("dialog", {
      name: "Annual leave notices",
    });
    const [printed] = await Promise.all([
      staffPage.waitForEvent("popup"),
      notice.getByRole("button", { name: "Print" }).click(),
    ]);
    await expect(
      printed.getByRole("cell", { name: "Leave year in progress" }),
    ).toBeVisible();
    await staffPage.context().close();
  });

  await open(page, "leave/annual-leave-notices", store.slug);
  // 到職兩年多：滿半年、滿一年、滿兩年
  await expect(
    page.getByRole("row").filter({ hasText: employee.email }),
  ).toHaveCount(3);
});

test("grants, edits and deletes an event leave allowance", async ({
  attendance,
  browser,
  employee,
  page,
  store,
  storeAdmin,
}) => {
  test.slow();

  const wedding = rosterSunday();
  const cases = () =>
    listOf<AttendanceLeaveCase>(storeAdmin, `${attendance.url}/leave-cases`);

  await open(page, "leave/cases", store.slug);
  const adding = await openDialog(page, "Add event leave allowance");
  await adding.getByRole("combobox", { name: "Employee" }).click();
  await page.getByRole("option").filter({ hasText: employee.email }).click();
  await adding.getByRole("combobox", { name: "Leave type" }).click();
  await page.getByRole("option", { name: "Marriage leave" }).click();
  await adding.getByRole("textbox", { name: "Event reference" }).fill("M1");
  await fillDate(page, adding, "Event date", dateDigits(wedding));
  await fillDate(page, adding, "Start time", dateDigits(wedding));
  await fillDate(page, adding, "End time", dateDigits(addDays(wedding, 30)));
  await adding.getByRole("textbox", { name: "Reason" }).fill("Wedding");
  await adding.getByRole("button", { name: "Save" }).click();
  await expect(
    page.getByText(`Added ${employee.name}'s Marriage leave allowance`),
  ).toBeVisible();
  // 婚假十四天
  expect(await cases()).toMatchObject([
    {
      employeeId: employee.id,
      grantedMinutes: 14 * 8 * 60,
      paidPercent: 100,
      reference: "M1",
      startsAt: startOfDay(wedding),
    },
  ]);

  const staffPage = await newStaffPage(browser, employee);
  await open(staffPage, "mine/requests", store.slug);
  await expect(
    staffPage.getByRole("list", { name: "Leave granted for an event" }),
  ).toContainText("M1");
  await staffPage.context().close();

  const row = page.getByRole("row").filter({ hasText: employee.email });
  const editing = await openFromRow(page, row, "Edit event leave allowance");
  await editing.getByRole("textbox", { name: "Event reference" }).fill("M2");
  await editing.getByRole("button", { name: "Save" }).click();
  await expect(
    page.getByText(`Updated ${employee.name}'s Marriage leave allowance`),
  ).toBeVisible();
  expect(await cases()).toMatchObject([{ reference: "M2" }]);

  await openFromRow(page, row, "Delete event leave allowance");
  await confirmDialog(page, "Delete event leave allowance");
  await expect(
    page.getByText(`Deleted ${employee.name}'s Marriage leave allowance`),
  ).toBeVisible();
  expect(await cases()).toEqual([]);
});

test("registers children, corrects one and undoes a deletion", async ({
  attendance,
  browser,
  employee,
  page,
  store,
  storeAdmin,
}) => {
  test.slow();

  const born = addDays(today(), -100);
  const children = () =>
    listOf<AttendanceParentalChild>(storeAdmin, `${attendance.url}/children`);
  await saveEmployee(storeAdmin, attendance, employee.request, {
    hiredAt: at(addDays(today(), -800), "00:00"),
  });

  await openEmployee(page, store.slug, employee.name);
  const dialog = await openDialog(
    page,
    "Edit children",
    `Children of ${employee.name}`,
  );
  const reference = dialog.getByRole("textbox", {
    name: "Verified child reference",
  });
  const label = dialog.getByRole("textbox", { name: "Child label" });

  await test.step("add, correct and delete children", async () => {
    for (const name of ["First", "Second"]) {
      await reference.fill(name);
      await label.fill(name);
      await fillDate(page, dialog, "Birth date", dateDigits(born));
      await dialog.getByRole("button", { name: "Add child" }).click();
      await expect(
        dialog.getByRole("listitem").filter({ hasText: name }),
      ).toBeVisible();
    }

    await dialog
      .getByRole("listitem")
      .filter({ hasText: "Second" })
      .getByRole("button", { name: "Edit child" })
      .click();
    await label.fill("Younger");
    await dialog.getByRole("button", { name: "Save" }).click();
    const younger = dialog.getByRole("listitem").filter({ hasText: "Younger" });
    await expect(younger).toBeVisible();

    await younger.getByRole("button", { name: "Delete child" }).click();
    await expect(page.getByText("Deleted child Younger")).toBeVisible();
    await expect(younger).toHaveCount(0);
    expect(await children()).toMatchObject([
      { birthDate: startOfDay(born), label: "First" },
    ]);

    // 刪錯可以復原；對話框開著時，外面的通知會標成 aria-hidden
    await page
      .getByRole("button", { includeHidden: true, name: "Undo" })
      .click();
    await expect(younger).toBeVisible();
    expect(await children()).toHaveLength(2);
  });

  await test.step("the employee sees them", async () => {
    const staffPage = await newStaffPage(browser, employee);
    await open(staffPage, "mine/requests", store.slug);
    await expandSection(staffPage, "Children");
    for (const name of ["First", "Younger"])
      await expect(
        staffPage.getByRole("list", { name: "Children" }),
      ).toContainText(name);
    await staffPage.context().close();
  });
});

test("an employee on parental leave withdraws, then gets an early return approved", async ({
  attendance,
  browser,
  employee,
  page,
  store,
  storeAdmin,
}) => {
  test.slow();

  const { url } = attendance;
  const start = rosterSunday();
  const returnsOn = addDays(start, 40);
  const { leaveCase, leaveTypeId } = await grantParentalLeave(
    storeAdmin,
    attendance,
    employee,
    start,
  );
  const leave = await json<{ id: string }>(
    await employee.request.post(`${url}/requests`, {
      data: {
        endsAt: at(addDays(start, 60), "00:00"),
        kind: "leave",
        leaveCaseId: leaveCase.id,
        leaveTypeId,
        reason: "E2E",
        startsAt: at(start, "00:00"),
      },
    }),
  );
  await json(
    await storeAdmin.patch(`${url}/requests/${leave.id}/review`, {
      data: { status: "approved" },
    }),
  );

  const staffPage = await newStaffPage(browser, employee);
  const askToReturn = async () => {
    await open(staffPage, "mine/requests", store.slug);
    const dialog = await openDialog(staffPage, "Early return");
    await fillDate(staffPage, dialog, "Return date", dateDigits(returnsOn));
    await dialog.getByRole("textbox", { name: "Reason" }).fill("Back to work");
    await dialog.getByRole("button", { name: "Submit request" }).click();
    await expect(dialog).toBeHidden();
  };
  const returns = () =>
    listOf<{ status: string }>(storeAdmin, `${url}/return-requests`);

  await test.step("ask and withdraw", async () => {
    await askToReturn();
    expect(await returns()).toMatchObject([{ status: "pending" }]);

    const parentalReturns = staffPage.getByRole("list", {
      name: "Return requests",
    });
    await openDialog(staffPage, "Withdraw");
    await confirmDialog(staffPage, "Withdraw", "Withdraw");
    await expect(
      parentalReturns.getByText("Withdrawn", { exact: true }),
    ).toBeVisible();
    expect(await returns()).toMatchObject([{ status: "withdrawn" }]);
  });

  await test.step("ask again and get approved", async () => {
    await askToReturn();

    await open(page, "pending", store.slug);
    const item = pendingItemOf(page, "Early return from leave", employee.name);
    const dialog = await openFromRow(page, item, "Approve");
    await dialog.getByRole("button", { name: "Approve" }).click();
    await expect(
      page.getByText(`Approved ${employee.name}'s early return request`),
    ).toBeVisible();
    await expect(item).toHaveCount(0);

    // 留停縮短到復職前一天
    expect(await attendance.requests()).toMatchObject([
      {
        endsAt: startOfDay(returnsOn),
        originalEndsAt: startOfDay(addDays(start, 60)),
      },
    ]);
    await open(staffPage, "mine/requests", store.slug);
    await expandSection(staffPage, "Return requests");
    await expect(
      staffPage
        .getByRole("list", { name: "Return requests" })
        .getByText("Approved", { exact: true }),
    ).toBeVisible();
    await staffPage.context().close();
  });
});

test("an employee applies for parental leave with the allowance granted for a child", async ({
  attendance,
  browser,
  employee,
  store,
  storeAdmin,
}) => {
  const start = rosterSunday();
  const { leaveCase } = await grantParentalLeave(
    storeAdmin,
    attendance,
    employee,
    start,
  );

  const staffPage = await newStaffPage(browser, employee);
  await open(staffPage, "mine/requests", store.slug);
  const dialog = await openDialog(staffPage, "Request leave");
  await dialog.getByRole("combobox", { name: "Leave type" }).click();
  await staffPage
    .getByRole("option", { exact: true, name: "Unpaid parental leave" })
    .click();
  // 結束日期當天也算在內
  for (const [label, date] of [
    ["First day", start],
    ["Last day", addDays(start, 59)],
  ])
    await fillDate(staffPage, dialog, label, dateDigits(date));
  await dialog.getByRole("textbox", { name: "Reason" }).fill("New baby");
  await dialog.getByRole("button", { name: "Submit request" }).click();
  await expect(
    dialog.getByText("Please select your granted allowance.", { exact: true }),
  ).toBeVisible();
  expect(await attendance.requests()).toEqual([]);

  await dialog.getByRole("combobox", { name: "Granted allowance" }).click();
  await staffPage.getByRole("option", { name: / left$/ }).click();
  await dialog.getByRole("button", { name: "Submit request" }).click();
  await expect(dialog).toBeHidden();
  expect(await attendance.requests()).toMatchObject([
    {
      endsAt: startOfDay(addDays(start, 60)),
      leaveCaseId: leaveCase.id,
      reason: "New baby",
      startsAt: startOfDay(start),
      status: "pending",
    },
  ]);
  await staffPage.context().close();
});

test("an admin grants childcare leave and the employee takes one whole day", async ({
  attendance,
  browser,
  employee,
  page,
  store,
  storeAdmin,
}) => {
  test.slow();

  const { url } = attendance;
  const monday = addDays(rosterSunday(), 1);
  await saveEmployee(storeAdmin, attendance, employee.request, {
    hiredAt: at(addDays(today(), -800), "00:00"),
  });
  await attendance.createShifts([{ date: monday, employeeId: employee.id }]);
  await json(
    await storeAdmin.post(`${url}/children`, {
      data: {
        birthDate: at(addDays(today(), -100), "00:00"),
        employeeId: employee.id,
        label: "First",
        reference: "Certificate",
      },
    }),
  );

  await test.step("grant 60 days until the ninth birthday", async () => {
    await open(page, "leave/cases", store.slug);
    const dialog = await openDialog(page, "Add event leave allowance");
    await dialog.getByRole("combobox", { name: "Employee" }).click();
    await page.getByRole("option", { name: employee.name }).click();
    await dialog.getByRole("combobox", { name: "Leave type" }).click();
    await page
      .getByRole("option", { exact: true, name: "Childcare leave" })
      .click();
    await expect(dialog.getByText(/^60 days per child/)).toBeVisible();
    await dialog.getByRole("combobox", { name: "Child" }).click();
    await page.getByRole("option", { name: /^First/ }).click();
    await dialog.getByRole("textbox", { name: "Reason" }).fill("Childcare");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog).toBeHidden();
  });

  const staffPage = await newStaffPage(browser, employee);
  await open(staffPage, "mine/requests", store.slug);
  const dialog = await openDialog(staffPage, "Request leave");
  await dialog.getByRole("combobox", { name: "Leave type" }).click();
  await staffPage
    .getByRole("option", { exact: true, name: "Childcare leave" })
    .click();
  await expect(
    dialog.getByRole("button", { name: "Part of a day" }),
  ).toBeHidden();
  await dialog.getByRole("combobox", { name: "Granted allowance" }).click();
  await staffPage.getByRole("option", { name: / left$/ }).click();
  await fillDate(staffPage, dialog, "Last day", dateDigits(monday));
  await fillDate(staffPage, dialog, "First day", dateDigits(monday));
  await dialog.getByRole("textbox", { name: "Reason" }).fill("Fever");
  await dialog.getByRole("button", { name: "Submit request" }).click();
  await expect(dialog).toBeHidden();

  const [request] = await attendance.requests();
  await json(
    await storeAdmin.patch(`${url}/requests/${request.id}/review`, {
      data: { status: "approved" },
    }),
  );
  expect(await attendance.requests()).toMatchObject([
    { leaveMinutes: 480, paidPercent: 0, status: "approved" },
  ]);
  await staffPage.context().close();
});

test("requests a whole day or part of one and sees the hours it uses first", async ({
  attendance,
  browser,
  employee,
  store,
}) => {
  test.slow();

  const monday = addDays(rosterSunday(), 1);
  await attendance.createShifts([{ date: monday, employeeId: employee.id }]);
  const staffPage = await newStaffPage(browser, employee);
  await open(staffPage, "mine/requests", store.slug);
  const dialog = await openDialog(staffPage, "Request leave");
  await dialog.getByRole("combobox", { name: "Leave type" }).click();
  await staffPage
    .getByRole("option", { exact: true, name: "Personal leave" })
    .click();

  await fillDate(staffPage, dialog, "Last day", dateDigits(monday));
  await fillDate(staffPage, dialog, "First day", dateDigits(monday));
  await expect(dialog.getByText("This leave will use 8 hr")).toBeVisible();

  await dialog.getByRole("button", { name: "Part of a day" }).click();
  await fillDate(staffPage, dialog, "Start time", `${dateDigits(monday)}0900`);
  await fillDate(staffPage, dialog, "End time", `${dateDigits(monday)}1100`);
  await expect(dialog.getByText("This leave will use 2 hr")).toBeVisible();

  await dialog.getByRole("button", { name: "Whole day" }).click();
  await expect(dialog.getByText("This leave will use 8 hr")).toBeVisible();
  await dialog.getByRole("textbox", { name: "Reason" }).fill("Family");
  await dialog.getByRole("button", { name: "Submit request" }).click();
  await expect(dialog).toBeHidden();
  expect(await attendance.requests()).toMatchObject([
    {
      endsAt: startOfDay(addDays(monday, 1)),
      reason: "Family",
      startsAt: startOfDay(monday),
      status: "pending",
    },
  ]);
  await staffPage.context().close();
});
