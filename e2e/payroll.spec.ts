import {
  type APIRequestContext,
  type Locator,
  type Page,
  expect,
} from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

import type {
  AttendanceShift,
  PayrollEarningType,
  PayrollStatement,
  PayrollTerms,
} from "@/types/attendance";

import { postAuth } from "./accounts";
import {
  confirmDialog,
  fillDate,
  openDialog,
  openFromRow,
  rowOf,
} from "./dialogs";
import { openEmployee, openPending, pendingItemOf } from "./pages";
import {
  type AttendanceApi,
  addDays,
  at,
  dateDigits,
  json,
  newStaffPage,
  saveEmployee,
  test,
  today,
  weekdayOf,
} from "./staff";

const payrollUrlOf = (attendanceUrl: string) =>
  attendanceUrl.replace(/attendance$/, "payroll");

const listOf = async <T>(request: APIRequestContext, url: string) =>
  (await json<{ data: T[] }>(await request.get(url))).data;

const lastMonth = () => addDays(`${today().slice(0, 7)}-01`, -1).slice(0, 7);

// 避開週五例假、週六休息和一月一日
const dateIn = (month: string, weekday: number) =>
  Array.from({ length: 7 }, (_, index) => addDays(`${month}-08`, index)).find(
    (date) => weekdayOf(date) === weekday,
  )!;

const approvePunches = async (
  attendance: AttendanceApi,
  employeeRequest: APIRequestContext,
  storeAdmin: APIRequestContext,
  shift: AttendanceShift,
  date: string,
  to = "18:00",
) => {
  const { id } = await json<{ id: string }>(
    await employeeRequest.post(`${attendance.url}/requests`, {
      data: {
        correctedEvents: [
          { action: "clockIn", occurredAt: at(date, "09:00") },
          { action: "clockOut", occurredAt: at(date, to) },
        ],
        endsAt: at(date, to),
        kind: "correction",
        reason: "E2E",
        shiftId: shift.id,
        startsAt: at(date, "09:00"),
      },
    }),
  );
  await json(
    await storeAdmin.patch(`${attendance.url}/requests/${id}/review`, {
      data: { status: "approved" },
    }),
  );
};

const PAYROLL_SETTINGS = {
  occupationalExperienceRateMicros: 1100,
  payday: 5,
};

// 發薪日和職災費率設好、有一天打完卡的班，薪資單才能覆核
const workOneDay = async (
  attendance: AttendanceApi,
  employeeRequest: APIRequestContext,
  employeeId: string,
  storeAdmin: APIRequestContext,
  month: string,
) => {
  const workday = dateIn(month, 2);
  await attendance.saveSettings(PAYROLL_SETTINGS);
  const [shift] = await attendance.createShifts([
    { date: workday, employeeId },
  ]);
  await approvePunches(attendance, employeeRequest, storeAdmin, shift, workday);

  return workday;
};

const saveTerms = async (
  storeAdmin: APIRequestContext,
  payrollUrl: string,
  employeeId: string,
  month: string,
) => {
  await json(
    await storeAdmin.put(`${payrollUrl}/terms`, {
      data: {
        allowanceCents: "0",
        effectiveFrom: `${month}-01`,
        employeeId,
        insurance: {
          employerPercent: 6,
          healthDependents: 0,
          taxMethod: "resident5",
          voluntaryHealthInsurance: false,
          voluntaryPercent: 0,
          withholdingDependents: 0,
        },
        otherDeductionCents: "0",
        salaryCents: "4800000",
        salaryType: "monthly",
      },
    }),
  );
};

const open = (page: Page, path: string, slug: string) =>
  page.goto(`/en/attendance/${path}?organization=${slug}`);

test("pays last month: pay settings, blocked draft, review, publish and payslip", async ({
  attendance,
  browser,
  employee,
  page,
  store,
  storeAdmin,
}) => {
  test.setTimeout(150_000);

  const payrollUrl = payrollUrlOf(attendance.url);
  const month = lastMonth();
  await saveEmployee(storeAdmin, attendance, employee.request, {
    hiredAt: at(addDays(today(), -100), "00:00"),
  });
  const statements = () =>
    listOf<PayrollStatement>(storeAdmin, `${payrollUrl}/statements`);

  await open(page, "payroll/statements", store.slug);
  const item = page
    .getByRole("list", { name: "Employee" })
    .getByRole("listitem")
    .filter({ hasText: employee.name });

  await test.step("set the monthly salary", async () => {
    const dialog = await openDialog(page, "Pay and insurance settings");
    await dialog.getByRole("combobox", { name: "Employee" }).click();
    await page.getByRole("option").filter({ hasText: employee.email }).click();
    await fillDate(
      page,
      dialog,
      "Effective month",
      `${month.slice(5)}${month.slice(0, 4)}`,
    );
    await dialog
      .getByRole("textbox", { name: /^Monthly salary/ })
      .fill("48000");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(
      page.getByText(`Updated ${employee.name}'s pay and insurance settings`),
    ).toBeVisible();

    const terms = await json<PayrollTerms[]>(
      await storeAdmin.get(`${payrollUrl}/terms`),
    );
    expect(terms).toMatchObject([
      {
        employeeId: employee.id,
        terms: { salaryCents: "4800000", salaryType: "monthly" },
      },
    ]);
    expect(new Date(terms[0].effectiveFrom).toISOString()).toBe(
      new Date(at(`${month}-01`, "00:00")).toISOString(),
    );
  });

  await test.step("a draft says what is still missing", async () => {
    // 預設試算上個月
    const dialog = await openFromRow(page, item, "Calculate");
    await expect(
      dialog.getByRole("combobox", { name: "Employee" }),
    ).toContainText(employee.email);
    await dialog.getByRole("button", { name: "Calculate" }).click();
    await expect(dialog).toBeHidden();

    const blockers = await openFromRow(
      page,
      item,
      "Fix issues",
      "Fix the open issues before confirming or publishing",
    );
    await expect(blockers.getByText(/^Set the payday/)).toBeVisible();
    await expect(
      blockers.getByText("No shifts exist for this month."),
    ).toBeVisible();
    await expect(
      blockers
        .getByRole("link", { name: "Clock-in, payday and insurance" })
        .first(),
    ).toHaveAttribute("href", /\/attendance\/settings\/general/);
    await expect(
      blockers.getByRole("link", { name: "Scheduling" }),
    ).toHaveAttribute("href", new RegExp(`date=${month}-01`));
    await blockers.getByRole("button", { name: "Close" }).first().click();
    await expect(blockers).toBeHidden();
  });

  const workday = await workOneDay(
    attendance,
    employee.request,
    employee.id,
    storeAdmin,
    month,
  );

  await test.step("recalculate once it is fixed", async () => {
    const dialog = await openFromRow(page, item, "Recalculate", "Calculate");
    await dialog.getByRole("button", { name: "Calculate" }).click();
    await expect.poll(statements).toMatchObject([
      {
        month,
        snapshot: { blockers: [], grossCents: "4800000" },
        status: "draft",
      },
    ]);
  });

  const staffPage = await newStaffPage(browser, employee);
  await test.step("the employee cannot see a draft", async () => {
    // 併頁前的扣繳憑單網址
    await open(staffPage, "mine/withholding", store.slug);
    await expect(staffPage).toHaveURL(
      `/en/attendance/mine/payslips?organization=${store.slug}`,
    );
    await expect(staffPage.getByText("No payslips yet.")).toBeVisible();
  });

  await test.step("review and publish", async () => {
    const reviewing = await openFromRow(page, item, "Confirm amount");
    await reviewing.getByRole("button", { name: "Confirm amount" }).click();
    await expect(page.getByText("Confirmed 1 payslip")).toBeVisible();

    const publishing = await openDialog(
      page,
      "Publish all (1)",
      "Publish to staff",
    );
    await publishing.getByRole("button", { name: "Publish to staff" }).click();
    await expect(page.getByText("Published 1 payslip")).toBeVisible();
    await expect(
      page.getByText("All payslips for this month are published."),
    ).toBeVisible();
    expect(await statements()).toMatchObject([{ status: "published" }]);
  });

  await test.step("the month is locked and the employee sees the payslip", async () => {
    const late = await storeAdmin.post(`${attendance.url}/shifts`, {
      data: {
        shifts: [
          {
            employeeId: employee.id,
            endsAt: at(addDays(workday, 1), "18:00"),
            startsAt: at(addDays(workday, 1), "09:00"),
          },
        ],
      },
    });
    expect(await late.json()).toMatchObject({ code: "payrollLocked" });

    await staffPage.reload();
    await expect(
      staffPage.getByRole("list", { name: "Payslips" }),
    ).toContainText("Net pay");
    const payslip = await openDialog(staffPage, "View payslip", /^Payslips /);
    await expect(payslip).toContainText("48,000");
    const [printed] = await Promise.all([
      staffPage.waitForEvent("popup"),
      payslip.getByRole("button", { name: "Print" }).click(),
    ]);
    await expect(
      printed.getByRole("cell").filter({ hasText: "48,000" }).first(),
    ).toBeVisible();
    await staffPage.context().close();
  });

  await test.step("the personnel cost report counts the published payslip", async () => {
    const reportPage = await page.context().newPage();
    const search = new URLSearchParams({
      month,
      organization: store.slug,
      tab: "personnel",
    });
    await reportPage.goto(`/en/reports?${search}`);
    await expect(
      reportPage.getByText("Headcount 1", { exact: true }),
    ).toBeVisible();
    await expect(
      reportPage.getByText("Gross pay NT$48,000", { exact: true }),
    ).toBeVisible();
    await reportPage.close();
  });

  await test.step("the yearly withholding summary counts what was paid", async () => {
    const supplement = await openDialog(
      page,
      "Employer NHI supplementary premium",
    );
    await expect(
      supplement.getByRole("textbox", { name: "Premium due" }),
    ).toBeVisible();

    const { paidOn } = (await statements())[0];
    await page.goto(
      `/en/attendance/payroll/withholding?organization=${store.slug}&year=${paidOn?.slice(0, 4)}`,
    );
    await expect(
      page.getByRole("gridcell").filter({ hasText: "48,000" }).first(),
    ).toBeVisible();
  });
});

test("still lists someone who left last month and is no longer a member until their pay is calculated", async ({
  attendance,
  employee,
  page,
  store,
  storeAdmin,
}) => {
  const month = lastMonth();
  await saveEmployee(storeAdmin, attendance, employee.request, {
    hiredAt: at(addDays(today(), -100), "00:00"),
    terminatedAt: at(`${month}-15`, "00:00"),
    terminationReason: "resignation",
  });
  await saveTerms(storeAdmin, payrollUrlOf(attendance.url), employee.id, month);
  await json(
    await postAuth(storeAdmin, "organization/remove-member", {
      memberIdOrEmail: employee.email,
      organizationId: store.id,
    }),
  );

  await open(page, "payroll/statements", store.slug);
  const item = page
    .getByRole("list", { name: "Employee" })
    .getByRole("listitem")
    .filter({ hasText: employee.name });
  await expect(item).toContainText("Not calculated yet");

  const dialog = await openFromRow(page, item, "Calculate");
  await dialog.getByRole("button", { name: "Calculate" }).click();
  await expect(dialog).toBeHidden();
  await expect(item).toBeVisible();
  await expect(item).not.toContainText("Not calculated yet");
});

// 月薪 48,000 元，平日每小時 200 元（除以 240 小時）
test("counts extra hours as overtime and pays them with the month's bonus", async ({
  attendance,
  employee,
  page,
  store,
  storeAdmin,
}) => {
  test.setTimeout(180_000);

  const payrollUrl = payrollUrlOf(attendance.url);
  const month = lastMonth();
  const hired = { hiredAt: at(addDays(today(), -100), "00:00") };
  await saveEmployee(storeAdmin, attendance, employee.request, hired);
  // 店主也是員工，但這個月沒有班
  const ownerId = await saveEmployee(storeAdmin, attendance, storeAdmin, hired);
  for (const id of [employee.id, ownerId])
    await saveTerms(storeAdmin, payrollUrl, id, month);

  const [monday, tuesday, wednesday] = [1, 2, 3].map((weekday) =>
    dateIn(month, weekday),
  );
  const shifts = await attendance.createShifts(
    [monday, tuesday, wednesday].map((date) => ({
      date,
      employeeId: employee.id,
    })),
  );
  const shiftOn = (date: string) =>
    shifts.find(
      ({ startsAt }) => +new Date(startsAt) === +new Date(at(date, "09:00")),
    )!;
  const punch = (date: string, to: string) =>
    approvePunches(
      attendance,
      employee.request,
      storeAdmin,
      shiftOn(date),
      date,
      to,
    );
  const overtime = async () =>
    (await attendance.requests())
      .filter(({ kind }) => kind === "overtime")
      .map(({ shiftId, status }) => ({ shiftId, status }));

  await test.step("count one day's extra hours", async () => {
    await punch(monday, "20:00");
    await openPending(page, store.slug);
    const item = pendingItemOf(
      page,
      "Time clocked outside the schedule",
      employee.name,
    );
    const dialog = await openFromRow(
      page,
      item,
      "Count as overtime",
      "Approve time outside schedule",
    );
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(
      page.getByText(`Approved ${employee.name}'s time outside schedule`),
    ).toBeVisible();
    await expect(item).toHaveCount(0);
    expect(await overtime()).toEqual([
      { shiftId: shiftOn(monday).id, status: "approved" },
    ]);
  });

  await test.step("count several days' extra hours at once", async () => {
    await punch(tuesday, "21:00");
    await punch(wednesday, "19:00");
    await page.goto(
      `/en/attendance/schedule/shifts?organization=${store.slug}`,
    );
    const title = "Approve selected time outside schedule (2)";
    // 三個班全選，已經算過的那天不會再算一次
    await expect(async () => {
      await page.getByRole("checkbox", { name: "Select all rows" }).check();
      await expect(page.getByRole("button", { name: title })).toBeEnabled({
        timeout: 1_000,
      });
    }).toPass();
    const dialog = await openDialog(page, title);
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Processed 2 items")).toBeVisible();
    const reviewed = await overtime();
    expect(reviewed).toHaveLength(3);
    expect(reviewed).toEqual(
      expect.arrayContaining(
        shifts.map(({ id }) => ({ shiftId: id, status: "approved" })),
      ),
    );
  });

  // 同意加班的日期改到加班之後，覆核時要確認這項違規
  await attendance.saveSettings({
    ...PAYROLL_SETTINGS,
    overtimeAgreedFrom: today(),
  });
  const earningTypes = `${payrollUrl}/earning-types`;
  for (const data of [
    { category: "wage", name: "Sales" },
    { category: "bonus", name: "Festival" },
  ])
    await json(await storeAdmin.post(earningTypes, { data }));

  const statements = () =>
    listOf<PayrollStatement>(storeAdmin, `${payrollUrl}/statements`);
  const item = page
    .getByRole("list", { name: "Employee" })
    .getByRole("listitem")
    .filter({ hasText: employee.name });
  const calculateAll = async (skipped: string) => {
    const dialog = await openDialog(page, "Calculate all", "Calculate");
    await expect(dialog.getByRole("combobox", { name: "Employee" })).toHaveText(
      "All employees",
    );
    await dialog.getByRole("button", { name: "Calculate" }).click();
    const result = page.getByRole("dialog", { name: skipped });
    await expect(
      result
        .getByRole("listitem")
        .filter({ hasText: "No shifts exist for this month." }),
    ).toBeVisible();

    return result;
  };

  await test.step("calculate everyone and skip whoever had no shifts", async () => {
    await open(page, "payroll/statements", store.slug);
    const skipped = await calculateAll("1 item was not processed");
    await expect(page.getByText(/^Calculated 1 payslip for /)).toBeVisible();
    await skipped.getByRole("button", { name: "Close" }).first().click();
    await expect(skipped).toBeHidden();

    // 加班 2、3、1 小時：每天前 2 小時乘 4/3，再來乘 5/3，共 200 × 25/3 元
    expect(await statements()).toMatchObject([
      {
        employeeId: employee.id,
        month,
        snapshot: {
          blockers: [],
          earnings: expect.arrayContaining([
            expect.objectContaining({
              amountCents: "166667",
              code: "overtimePay",
              seconds: 6 * 3600,
            }),
          ]),
          grossCents: "4966700",
          violations: ["overtimeAgreementRequired"],
        },
        status: "draft",
      },
    ]);
  });

  await test.step("add the month's bonus", async () => {
    const dialog = await openFromRow(page, item, "Recalculate", "Calculate");
    for (const [index, [name, amount]] of [
      ["Sales (Regular wages)", "4800"],
      ["Festival (Non-regular bonus)", "1000"],
    ].entries()) {
      await dialog.getByRole("button", { exact: true, name: "Add" }).click();
      await dialog
        .getByRole("combobox", { name: "Bonus or allowance" })
        .nth(index)
        .click();
      await page.getByRole("option", { name }).click();
      await dialog
        .getByRole("textbox", { name: /^Amount/ })
        .nth(index)
        .fill(amount);
    }
    await dialog.getByRole("button", { name: "Calculate" }).click();
    await expect(dialog).toBeHidden();

    // 每月都有的業績獎金算進加班時薪（220 元），節日獎金不算
    expect(await statements()).toMatchObject([
      { snapshot: { blockers: [], grossCents: "5563400" }, status: "draft" },
    ]);
    const payslip = await openFromRow(page, item, "View payslip", /^Payslips /);
    for (const amount of ["1,833.33", "4,800.00", "1,000.00", "55,634.00"])
      await expect(payslip.getByText(amount).first()).toBeVisible();
    await payslip.getByRole("button", { name: "Close" }).first().click();
    await expect(payslip).toBeHidden();
  });

  await test.step("acknowledge the violation before confirming", async () => {
    const reviewing = await openFromRow(page, item, "Confirm amount");
    await expect(
      reviewing.getByText(
        /^Overtime and rest-day work require union or labor–management/,
      ),
    ).toBeVisible();
    const confirm = reviewing.getByRole("button", { name: "Confirm amount" });
    await confirm.click();
    await expect(
      reviewing.getByText(
        "Acknowledge the violations above before confirming.",
      ),
    ).toBeVisible();
    expect(await statements()).toMatchObject([{ status: "draft" }]);

    await reviewing
      .getByRole("checkbox", { name: /^I confirm these violations occurred/ })
      .check();
    await confirm.click();
    await expect(page.getByText("Confirmed 1 payslip")).toBeVisible();
  });

  await test.step("leave the confirmed payslip alone when calculating everyone again", async () => {
    const skipped = await calculateAll("2 items were not processed");
    await expect(
      skipped
        .getByRole("listitem")
        .filter({ hasText: "This payslip has been reviewed" }),
    ).toBeVisible();
    expect(await statements()).toMatchObject([
      { snapshot: { grossCents: "5563400" }, status: "reviewed" },
    ]);
  });
});

test("pays double for emergency work on a regular leave day once the cause and make-up rest are recorded", async ({
  attendance,
  employee,
  page,
  store,
  storeAdmin,
}) => {
  test.slow();

  const payrollUrl = payrollUrlOf(attendance.url);
  const month = lastMonth();
  await saveEmployee(storeAdmin, attendance, employee.request, {
    hiredAt: at(addDays(today(), -100), "00:00"),
  });
  await saveTerms(storeAdmin, payrollUrl, employee.id, month);
  await attendance.saveSettings(PAYROLL_SETTINGS);
  const friday = dateIn(month, 5);
  const [shift] = await attendance.createShifts([
    { date: friday, employeeId: employee.id },
  ]);
  expect(shift).toMatchObject({ dayKind: "regularLeave" });
  await approvePunches(
    attendance,
    employee.request,
    storeAdmin,
    shift,
    friday,
    "20:00",
  );

  await openPending(page, store.slug);
  const dialog = await openFromRow(
    page,
    pendingItemOf(page, "Time clocked outside the schedule", employee.name),
    "Count as overtime",
    "Approve time outside schedule",
  );
  const save = dialog.getByRole("button", { name: "Save" });
  await save.click();
  for (const message of [
    "Please select your statutory cause.",
    "Reported time is required.",
    "Make-up rest start is required.",
    "Make-up rest end is required.",
  ])
    await expect(dialog.getByText(message)).toBeVisible();

  await dialog.getByRole("combobox", { name: "Statutory cause" }).click();
  await page.getByRole("option", { name: "Unexpected emergency" }).click();
  // 隔天早上報備，下週一整天補休
  const makeup = addDays(friday, 3);
  for (const [label, digits] of [
    ["Reported at", `${dateDigits(addDays(friday, 1))}1000AM`],
    ["Make-up rest starts", `${dateDigits(makeup)}1200AM`],
    ["Make-up rest ends", `${dateDigits(addDays(makeup, 1))}1200AM`],
  ])
    await fillDate(page, dialog, label, digits);
  await save.click();
  await expect(
    page.getByText(`Approved ${employee.name}'s time outside schedule`),
  ).toBeVisible();

  await open(page, "payroll/statements", store.slug);
  const drafting = await openFromRow(
    page,
    page
      .getByRole("list", { name: "Employee" })
      .getByRole("listitem")
      .filter({ hasText: employee.name }),
    "Calculate",
  );
  await drafting.getByRole("button", { name: "Calculate" }).click();
  await expect(drafting).toBeHidden();

  // 8 小時內加發一天工資（200 × 8 元），超過的 2 小時乘 2
  expect(
    await listOf<PayrollStatement>(storeAdmin, `${payrollUrl}/statements`),
  ).toMatchObject([
    {
      snapshot: {
        blockers: [],
        earnings: expect.arrayContaining([
          expect.objectContaining({
            amountCents: "160000",
            code: "holidayPay",
          }),
          expect.objectContaining({
            amountCents: "80000",
            code: "overtimePay",
          }),
        ]),
        grossCents: "5040000",
      },
      status: "draft",
    },
  ]);
});

test("adds, renames and deletes a bonus or allowance", async ({
  attendance,
  page,
  store,
  storeAdmin,
}) => {
  const items = async () =>
    (
      await listOf<PayrollEarningType>(
        storeAdmin,
        `${payrollUrlOf(attendance.url)}/earning-types`,
      )
    ).map(({ category, name }) => ({ category, name }));

  await open(page, "payroll/earning-types", store.slug);
  const adding = await openDialog(page, "Add bonus or allowance");
  await adding.getByRole("textbox", { name: "Name" }).fill("Performance");
  await adding.getByRole("combobox", { name: "Category" }).click();
  await page.getByRole("option", { name: /Regular wages/ }).click();
  await adding.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText('Added "Performance"')).toBeVisible();

  const editing = await openFromRow(
    page,
    rowOf(page, "Performance"),
    "Edit bonus or allowance",
  );
  await editing.getByRole("textbox", { name: "Name" }).fill("Sales");
  await editing.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText('Updated "Sales"')).toBeVisible();
  expect(await items()).toEqual([{ category: "wage", name: "Sales" }]);

  await openFromRow(page, rowOf(page, "Sales"), "Delete bonus or allowance");
  await confirmDialog(page, "Delete bonus or allowance");
  await expect(page.getByText('Deleted "Sales"')).toBeVisible();
  expect(await items()).toEqual([]);
});

test("fills in the filing details and downloads the yearly withholding file", async ({
  attendance,
  employee,
  page,
  store,
  storeAdmin,
}) => {
  test.slow();

  const businessNumber = "04595257";
  const payrollUrl = payrollUrlOf(attendance.url);
  const month = lastMonth();
  await saveEmployee(storeAdmin, attendance, employee.request, {
    hiredAt: at(addDays(today(), -100), "00:00"),
  });
  await saveTerms(storeAdmin, payrollUrl, employee.id, month);
  await workOneDay(
    attendance,
    employee.request,
    employee.id,
    storeAdmin,
    month,
  );
  const { id, paidOn } = await json<PayrollStatement>(
    await storeAdmin.post(`${payrollUrl}/statements`, {
      data: { employeeId: employee.id, idempotencyKey: randomUUID(), month },
    }),
  );
  for (const action of ["review", "publish"])
    expect(
      await json(
        await storeAdmin.patch(`${payrollUrl}/statements/${action}`, {
          data: { ids: [id], reason: "" },
        }),
      ),
    ).toMatchObject({ skipped: [], succeeded: [id] });

  // 公司登記資料要連經濟部查，測試給固定的
  await page.route("**/api/gcis/**", (route) =>
    route.fulfill({
      headers: {
        "access-control-allow-credentials": "true",
        "access-control-allow-origin": "http://localhost:3002",
      },
      json: { address: "E2E Road", name: "E2E", representativeName: "Chen" },
    }),
  );
  const year = Number(paidOn!.slice(0, 4));
  await page.goto(
    `/en/attendance/payroll/withholding?organization=${store.slug}&year=${year}`,
  );
  const download = page.getByRole("button", { name: "Download filing file" });
  // 按鈕停用時，提示和標籤都在外層
  await expect(
    page.getByLabel("Fill in the withholding unit details first"),
  ).toBeVisible();

  await test.step("withholding unit", async () => {
    const unit = await openDialog(page, "Withholding unit details");
    await unit
      .getByRole("textbox", { name: "Business ID number" })
      .fill(businessNumber);
    await expect(
      unit.getByRole("textbox", { name: "Withholding unit name" }),
    ).toHaveValue("E2E");
    for (const [label, value] of [
      ["Contact person", "Lin"],
      ["Tax office code", "H01"],
      ["Withholding tax registration number", "123456789"],
      ["Contact phone", "03-1234567"],
      ["Email", "owner@e2e.test"],
    ])
      await unit.getByRole("textbox", { name: label }).fill(value);
    await unit.getByRole("button", { name: "Save" }).click();
    await expect(
      page.getByText("Withholding unit details saved"),
    ).toBeVisible();
    await expect(
      page.getByLabel(/missing their national ID number/),
    ).toBeVisible();
  });

  await test.step("national ID number and address", async () => {
    const identity = await openFromRow(
      page,
      page.getByRole("row"),
      "Edit filing details",
      `Filing details for ${employee.name}`,
    );
    const taxId = identity.getByRole("textbox", { name: "National ID number" });
    await identity
      .getByRole("textbox", { name: "Registered address" })
      .fill("E2E Road");
    // 檢查碼不對的身分證號不能存
    await taxId.fill("A123456788");
    await identity.getByRole("button", { name: "Save" }).click();
    await expect(
      page.getByText("The national ID number check digit is invalid."),
    ).toBeVisible();
    await taxId.fill("A123456789");
    await identity.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Filing details saved")).toBeVisible();
    await expect(page.getByText("A123456789")).toHaveCount(0);
  });

  await expect(download).toBeEnabled();
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    download.click(),
  ]);
  expect(file.suggestedFilename()).toBe(`${businessNumber}.${year - 1911}.U8`);
  const content = await readFile(await file.path(), "utf8");
  // 給付總額、扣 5%、給付淨額
  expect(content).toContain("|50|A123456789|0|48000|2400|45600|");
});

test("saves where staff may punch, the payday and the overtime consent", async ({
  attendance,
  page,
  store,
  storeAdmin,
}) => {
  test.slow();

  await open(page, "settings/general", store.slug);
  const updated = page.getByText(
    "Updated clock-in, payday and insurance settings",
  );
  // 沒重新整理前再開視窗，送出的是舊的更新時間，會被當成別人改過
  const save = async (dialog: Locator, shown: string) => {
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog).toBeHidden();
    await expect(updated.last()).toBeVisible();
    await expect(page.getByText(shown)).toBeVisible();
  };

  let dialog = await openDialog(page, "Edit clock-in settings");
  await dialog.getByRole("textbox", { name: "Store latitude" }).fill("25.05");
  await dialog.getByRole("textbox", { name: "Store longitude" }).fill("121.2");
  await dialog.getByRole("textbox", { name: "Radius (meters)" }).fill("150");
  await dialog
    .getByPlaceholder("Please enter your static public IP")
    .first()
    .fill("203.0.113.7");
  await dialog
    .getByRole("textbox", { name: "Grace period (minutes)" })
    .fill("5");
  await save(dialog, "203.0.113.7");

  dialog = await openDialog(page, "Edit insurance settings");
  await dialog
    .getByRole("textbox", { name: "Labor insurance unit number" })
    .fill("12345678A");
  await save(dialog, "12345678A");

  dialog = await openDialog(page, "Edit payday and overtime settings");
  await dialog.getByRole("textbox", { name: "Payday" }).fill("10");
  await dialog
    .getByRole("checkbox", { name: "Payday falls in the following month" })
    .check();
  const consent = addDays(today(), -7);
  await fillDate(
    page,
    dialog,
    "Overtime consent date",
    `${consent.slice(5, 7)}${consent.slice(8)}${consent.slice(0, 4)}`,
  );
  await save(dialog, "Day 10 of the following month");

  const saved = await json<Record<string, unknown>>(
    await storeAdmin.get(`${attendance.url}/settings`),
  );
  expect(saved).toMatchObject({
    graceMinutes: 5,
    laborInsuranceUnitCode: "12345678A",
    latitude: 25.05,
    longitude: 121.2,
    overtimeAgreedFrom: consent,
    payday: 10,
    paydayNextMonth: true,
    radiusMeters: 150,
  });
  expect(saved.allowedIps).toContain("203.0.113.7");
});

test("keeps the settings someone else saved while the dialog was open", async ({
  attendance,
  page,
  store,
}) => {
  await open(page, "settings/general", store.slug);
  const title = "Edit clock-in settings";
  const dialog = await openDialog(page, title);
  const gracePeriod = dialog.getByRole("textbox", {
    name: "Grace period (minutes)",
  });
  await gracePeriod.fill("5");
  await attendance.saveSettings({ payday: 10 });
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(
    page.getByText(/^The attendance settings changed after you opened them/),
  ).toBeVisible();
  await expect(dialog).toBeHidden();

  await expect(page.getByText("Day 10 of the same month")).toBeVisible();
  await openDialog(page, title);
  await gracePeriod.fill("5");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(
    page.getByText("Updated clock-in, payday and insurance settings"),
  ).toBeVisible();
});

test("a store manager cannot open payroll, withholding or attendance settings", async ({
  attendance,
  browser,
  employee,
  store,
}) => {
  const staffPage = await newStaffPage(browser, employee);
  for (const path of [
    "payroll/statements",
    "payroll/statements/records",
    "payroll/earning-types",
    "payroll/withholding",
    "settings/general",
  ]) {
    await open(staffPage, path, store.slug);
    await expect(
      staffPage.getByRole("heading", { name: "Page not found" }),
    ).toBeVisible();
  }
  await staffPage.context().close();

  const payrollUrl = payrollUrlOf(attendance.url);
  for (const url of [
    `${payrollUrl}/statements`,
    `${payrollUrl}/terms`,
    `${payrollUrl}/withholding-certificates?year=${today().slice(0, 4)}`,
  ])
    expect((await employee.request.get(url)).status()).toBe(403);
});

test("reviews and publishes selected payslips from the full list", async ({
  attendance,
  employee,
  page,
  store,
  storeAdmin,
}) => {
  test.slow();

  const payrollUrl = payrollUrlOf(attendance.url);
  const month = lastMonth();
  await saveEmployee(storeAdmin, attendance, employee.request, {
    hiredAt: at(addDays(today(), -100), "00:00"),
  });
  await saveTerms(storeAdmin, payrollUrl, employee.id, month);
  await workOneDay(
    attendance,
    employee.request,
    employee.id,
    storeAdmin,
    month,
  );
  await json(
    await storeAdmin.post(`${payrollUrl}/statements`, {
      data: { employeeId: employee.id, idempotencyKey: randomUUID(), month },
    }),
  );

  await open(page, "payroll/statements/records", store.slug);
  for (const [button, title, message, status] of [
    [
      "Confirm selected (1)",
      "Confirm amount",
      "Confirmed 1 payslip",
      "reviewed",
    ],
    [
      "Publish selected (1)",
      "Publish to staff",
      "Published 1 payslip",
      "published",
    ],
  ])
    await test.step(status, async () => {
      const row = page.getByRole("row").filter({ hasText: employee.email });
      await expect(async () => {
        await row.getByRole("checkbox").check({ timeout: 1_000 });
        await expect(page.getByRole("button", { name: button })).toBeEnabled({
          timeout: 1_000,
        });
      }).toPass();
      const dialog = await openDialog(page, button, title);
      await dialog.getByRole("button", { name: title }).click();
      await expect(page.getByText(message)).toBeVisible();
      expect(
        await listOf<PayrollStatement>(storeAdmin, `${payrollUrl}/statements`),
      ).toMatchObject([{ status }]);
    });
});

test("shows the new salary on the employee page once it is saved", async ({
  attendance,
  employee,
  page,
  store,
  storeAdmin,
}) => {
  await saveEmployee(storeAdmin, attendance, employee.request, {
    hiredAt: at(addDays(today(), -100), "00:00"),
  });

  await openEmployee(page, store.slug, employee.name);
  const pay = page.getByRole("region", { name: "Pay and insurance" });
  await expect(pay.getByText("50,000")).toBeHidden();

  const dialog = await openDialog(
    page,
    "Edit pay and insurance",
    "Pay and insurance settings",
  );
  await expect(
    dialog.getByRole("textbox", {
      name: "Insurance, tax and adjustment evidence",
    }),
  ).toBeHidden();
  await dialog.getByRole("textbox", { name: /^Monthly salary/ }).fill("50000");
  await dialog.getByRole("button", { name: "Save" }).click();

  await expect(pay.getByText("50,000", { exact: false }).first()).toBeVisible();
});
