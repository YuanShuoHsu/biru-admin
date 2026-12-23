import { type APIRequestContext, type Page, expect } from "@playwright/test";

import type {
  PayrollEarningType,
  PayrollStatement,
  PayrollTerms,
} from "@/types/attendance";

import {
  confirmDialog,
  fillDate,
  openDialog,
  openFromRow,
  rowOf,
} from "./dialogs";
import {
  addDays,
  at,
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
  const month = addDays(`${today().slice(0, 7)}-01`, -1).slice(0, 7);
  await saveEmployee(storeAdmin, attendance, employee.request, {
    hiredAt: at(addDays(today(), -100), "00:00"),
  });
  const statements = () =>
    listOf<PayrollStatement>(storeAdmin, `${payrollUrl}/statements`);

  await open(page, "payroll/statements", store.slug);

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
    const dialog = await openDialog(page, "Draft calculation");
    // 預設試算上個月
    await dialog.getByRole("combobox", { name: "Employee" }).click();
    await page.getByRole("option").filter({ hasText: employee.email }).click();
    await dialog.getByRole("button", { name: "Save" }).click();

    await expect(dialog).toBeHidden();

    const blockers = await openFromRow(
      page,
      page.getByRole("row"),
      "Resolve the listed issues before review or publication.",
    );
    await expect(blockers.getByText(/^Set the payday/)).toBeVisible();
    await expect(
      blockers.getByText("No shifts exist for this month."),
    ).toBeVisible();
    await expect(
      blockers.getByRole("link", { name: "Attendance settings" }).first(),
    ).toHaveAttribute("href", /\/attendance\/settings\/general/);
    await blockers.getByRole("button", { name: "Close" }).first().click();
    await expect(blockers).toBeHidden();
  });

  // 避開週五例假和週六休息
  const workday = Array.from({ length: 7 }, (_, index) =>
    addDays(`${month}-08`, index),
  ).find((date) => weekdayOf(date) === 2)!;
  await attendance.saveSettings({
    occupationalExperienceRateMicros: 1100,
    payday: 5,
  });
  const [shift] = await attendance.createShifts([
    { date: workday, employeeId: employee.id },
  ]);
  const { id: correctionId } = await json<{ id: string }>(
    await employee.request.post(`${attendance.url}/requests`, {
      data: {
        correctedEvents: [
          { action: "clockIn", occurredAt: at(workday, "09:00") },
          { action: "clockOut", occurredAt: at(workday, "18:00") },
        ],
        endsAt: at(workday, "18:00"),
        kind: "correction",
        reason: "E2E",
        shiftId: shift.id,
        startsAt: at(workday, "09:00"),
      },
    }),
  );
  await json(
    await storeAdmin.patch(
      `${attendance.url}/requests/${correctionId}/review`,
      { data: { status: "approved" } },
    ),
  );

  await test.step("recalculate once it is fixed", async () => {
    await page
      .getByRole("row")
      .getByLabel("Recalculate", { exact: true })
      .click();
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
    await open(staffPage, "mine/payslips", store.slug);
    await expect(staffPage.getByText("No rows.")).toBeVisible();
  });

  await test.step("review and publish", async () => {
    const reviewing = await openFromRow(page, page.getByRole("row"), "Approve");
    await reviewing.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Reviewed 1 payslip")).toBeVisible();

    const publishing = await openFromRow(
      page,
      page.getByRole("row"),
      "Publish payslip",
    );
    await publishing.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Published 1 payslip")).toBeVisible();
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
      staffPage.getByRole("gridcell").filter({ hasText: "48,000" }).first(),
    ).toBeVisible();
    await staffPage.context().close();
  });

  await test.step("the yearly withholding summary counts what was paid", async () => {
    const supplement = await openDialog(
      page,
      "Employer NHI supplementary premium",
    );
    await expect(supplement.getByText("Premium due")).toBeVisible();

    const { paidOn } = (await statements())[0];
    await page.goto(
      `/en/attendance/payroll/withholding?organization=${store.slug}&year=${paidOn?.slice(0, 4)}`,
    );
    await expect(
      page.getByRole("gridcell").filter({ hasText: "48,000" }).first(),
    ).toBeVisible();
  });
});

test("adds, renames and deletes a pay item", async ({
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
  const adding = await openDialog(page, "Add pay item");
  await adding.getByRole("textbox", { name: "Name" }).fill("Performance");
  await adding.getByRole("combobox", { name: "Category" }).click();
  await page.getByRole("option", { name: /Regular wages/ }).click();
  await adding.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText('Added "Performance"')).toBeVisible();

  const editing = await openFromRow(
    page,
    rowOf(page, "Performance"),
    "Edit pay item",
  );
  await editing.getByRole("textbox", { name: "Name" }).fill("Sales");
  await editing.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText('Updated "Sales"')).toBeVisible();
  expect(await items()).toEqual([{ category: "wage", name: "Sales" }]);

  await openFromRow(page, rowOf(page, "Sales"), "Delete pay item");
  await confirmDialog(page, "Delete pay item");
  await expect(page.getByText('Deleted "Sales"')).toBeVisible();
  expect(await items()).toEqual([]);
});

test("fills in the filing details that go into the yearly withholding file", async ({
  attendance,
  employee,
  page,
  store,
  storeAdmin,
}) => {
  test.slow();

  const businessNumber = "04595257";
  const year = Number(today().slice(0, 4));
  const summary = async () =>
    storeAdmin.get(
      `${payrollUrlOf(attendance.url)}/withholding-certificates?year=${year}`,
    );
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

  await open(page, "payroll/withholding", store.slug);
  await expect(
    page.getByText("Fill in the withholding unit details first"),
  ).toBeVisible();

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
  await expect(page.getByText("Withholding unit details saved")).toBeVisible();
  expect(await (await summary()).json()).toMatchObject({
    unit: { businessNumber, representativeName: "Chen", taxOfficeCode: "H01" },
  });

  await open(page, "settings/employees", store.slug);
  const row = page.getByRole("row").filter({ hasText: employee.email });
  const identity = await openFromRow(
    page,
    row,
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
  await expect(identity).toBeVisible();
  await taxId.fill("A123456789");
  await identity.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Filing details saved")).toBeVisible();

  const file = await json<{ content: string; fileName: string }>(
    await storeAdmin.get(
      `${payrollUrlOf(attendance.url)}/withholding-file?year=${year}`,
    ),
  );
  expect(file.fileName).toBe(`${businessNumber}.${year - 1911}.U8`);
  expect(file.content).toContain(`H01||${businessNumber}|1|E2E|E2E Road`);
});

test("saves where staff may punch, the payday and the overtime consent", async ({
  attendance,
  page,
  store,
  storeAdmin,
}) => {
  test.slow();

  await open(page, "settings/general", store.slug);
  const dialog = await openDialog(page, "Edit attendance settings");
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
  await dialog
    .getByRole("textbox", { name: "Labor insurance unit number" })
    .fill("12345678A");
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
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Updated attendance settings")).toBeVisible();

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

test("a store manager cannot open payroll, withholding or attendance settings", async ({
  attendance,
  browser,
  employee,
  store,
}) => {
  const staffPage = await newStaffPage(browser, employee);
  for (const path of [
    "payroll/statements",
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
