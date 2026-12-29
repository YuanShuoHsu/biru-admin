import { type Locator, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

import { postAuth } from "./accounts";
import { API_URL } from "./catalogItems";
import { rowOf } from "./dialogs";
import { createIngredient, createRecipe } from "./ingredients";
import {
  json,
  newStaffPage,
  saveEmployee,
  test as staffTest,
  today,
  weekdayOf,
} from "./staff";

const HOUR_MS = 60 * 60 * 1000;

interface StaffOrder {
  itemName: string;
  menuItemId: string;
  orderNumber: string;
  slug: string;
}

// 排 4 小時班、打了卡又同意電子簽署的員工，點兩杯含稅 100 元的飲料：一杯免費、一杯 85 折
const test = staffTest.extend<{ staffOrder: StaffOrder }>({
  // 例假與休息日的班沒有員工優惠，避開今天，不然遇到週五、週六就會失敗
  employee: async ({ attendance, colleague, storeAdmin }, provide) => {
    const weekday = weekdayOf(today());
    await provide({
      ...colleague,
      id: await saveEmployee(storeAdmin, attendance, colleague.request, {
        regularLeaveWeekday: (weekday + 2) % 7,
        restDayWeekday: (weekday + 3) % 7,
      }),
    });
  },
  staffOrder: async (
    { attendance, employee, playwright, store, storeAdmin },
    provide,
  ) => {
    const storeUrl = `${API_URL}/api/organizations/${store.slug}`;
    const itemName = `Staff tea ${randomUUID().slice(0, 8)}`;
    const name = Object.fromEntries(
      ["zh-TW", "zh-CN", "en", "ja", "ko"].map((lang) => [lang, itemName]),
    );
    const { id: sectionId } = await json<{ id: string }>(
      await storeAdmin.post(`${API_URL}/api/catalog/sections`, {
        data: { name, staffBenefit: "drink" },
      }),
    );
    const { id: catalogItemId } = await json<{ id: string }>(
      await storeAdmin.post(
        `${API_URL}/api/catalog/sections/${sectionId}/items`,
        { data: { name } },
      ),
    );
    const { id: menuItemId } = await json<{ id: string }>(
      await storeAdmin.post(`${storeUrl}/menu-items`, {
        data: { catalogItemId, offer: { price: "100" } },
      }),
    );
    await json(
      await postAuth(storeAdmin, "organization/update", {
        data: { openingHours: "Mo-Su 00:00-00:00" },
        organizationId: store.id,
      }),
    );
    await json(
      await storeAdmin.put(`${storeUrl}/tax-registration`, {
        data: {
          taxDeregisteredOn: null,
          taxId: "04595257",
          taxResumedOn: null,
          taxSuspendedFrom: null,
        },
      }),
    );

    const startsAt = Date.now();
    const [shift] = await json<{ id: string }[]>(
      await storeAdmin.post(`${attendance.url}/shifts`, {
        data: {
          shifts: [
            {
              employeeId: employee.id,
              endsAt: new Date(startsAt + 4 * HOUR_MS).toISOString(),
              startsAt: new Date(startsAt).toISOString(),
            },
          ],
        },
      }),
    );
    await json(
      await employee.request.post(`${attendance.url}/punch`, {
        data: {
          accuracy: 10,
          action: "clockIn",
          idempotencyKey: randomUUID(),
          latitude: 25.0427,
          locatedAt: new Date().toISOString(),
          longitude: 121.5119,
          shiftId: shift.id,
        },
      }),
    );
    await json(
      await employee.request.put(`${attendance.url}/me/meal-signature`, {
        data: { agreed: true },
      }),
    );

    // 掃 QR code 的點餐資格是 cookie，下單的員工用自己的 context
    const customer = await playwright.request.newContext({
      storageState: await employee.request.storageState(),
    });
    const { token } = await json<{ token: string }>(
      await storeAdmin.get(`${storeUrl}/order-modes/counter/token`),
    );
    const scanned = await customer.get(`${storeUrl}/order-qr`, {
      maxRedirects: 0,
      params: { mode: "counter", modeToken: token },
    });
    expect(scanned.status()).toBe(303);
    const { id, orderNumber, total } = await json<{
      id: string;
      orderNumber: string;
      total: string;
    }>(
      await customer.post(`${storeUrl}/orders`, {
        data: {
          customer: { name: employee.name, telephone: "+886912345678" },
          invoice: { type: "personal" },
          items: [{ addOns: [], menuItemId, modifiers: {}, quantity: 2 }],
          mode: "counter",
          payment: "Cash",
        },
      }),
    );
    expect(total).toBe("85.00");
    await customer.dispose();
    for (const status of [
      "OrderProcessing",
      "OrderPickupAvailable",
      "OrderDelivered",
    ])
      await json(
        await storeAdmin.patch(`${storeUrl}/orders/transitions/${status}`, {
          data: { orderIds: [id] },
        }),
      );

    await provide({ itemName, menuItemId, orderNumber, slug: store.slug });
  },
});

test("shows the free staff serving on the order and its deemed sale in the invoice report", async ({
  page,
  staffOrder: { itemName, orderNumber, slug },
}) => {
  await page.goto(`/en/orders/list?organization=${slug}`);
  const dialog = page.getByRole("dialog", { name: "View order details" });
  await expect(async () => {
    if (!(await dialog.isVisible()))
      await page
        .getByRole("row")
        .filter({ hasText: orderNumber })
        .getByLabel("View order details", { exact: true })
        .click({ timeout: 1_000 });
    await expect(dialog).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await expect(dialog.getByText(new RegExp(`^${itemName} . 1$`))).toHaveCount(
    2,
  );
  await expect(
    dialog.getByText("Free staff drink, worth TWD 100"),
  ).toBeVisible();
  await expect(dialog.getByText("TWD 0", { exact: true })).toBeVisible();
  await expect(
    dialog.getByText("TWD 85", { exact: true }).first(),
  ).toBeVisible();

  await page.goto(`/en/reports?organization=${slug}&tab=invoices`);
  await expect(
    page.getByText("Of which staff meals (deemed sales)", { exact: true }),
  ).toBeVisible();
});

test("lists staff sales separately in the sales report and its export", async ({
  page,
  staffOrder: { slug },
}) => {
  await page.goto(`/en/reports?organization=${slug}&tab=sales`);
  const staffSales = page
    .getByText("Of which staff sales", { exact: true })
    .locator("..");
  await expect(staffSales).toContainText("Orders 1");
  // 免費那杯不算營收，只有 85 折那杯
  await expect(staffSales).toContainText("Revenue TWD 85");

  const [csv] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Export CSV" }).click(),
  ]);
  expect(await readFile(await csv.path(), "utf8")).toContain(
    "Of which staff sales,1,85,15,0,85",
  );
});

test("reports the month's staff meals and downloads the meal roster", async ({
  employee,
  page,
  staffOrder: { slug },
}) => {
  const month = today().slice(0, 7);
  await page.goto(
    `/en/reports?${new URLSearchParams({ month, organization: slug, tab: "staffMeals" })}`,
  );

  // 85 折那杯是員工自己付的，只有免費那杯算伙食
  await expect(page.getByText("Drinks 1", { exact: true })).toBeVisible();
  await expect(page.getByText("Meals 0", { exact: true })).toBeVisible();
  await expect(page.getByText(/^1 serving has no recipe/)).toBeVisible();
  await expect(page.getByText(/Anything above TWD 3,000 per/)).toBeVisible();
  await expect(
    rowOf(page, employee.name).getByRole("gridcell", {
      exact: true,
      name: "1",
    }),
  ).not.toHaveCount(0);

  const [csv] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Export CSV" }).click(),
  ]);
  expect(csv.suggestedFilename()).toContain(`Staff meals_${month}.csv`);
  expect(await readFile(await csv.path(), "utf8")).toContain(employee.name);

  const [roster] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download meal roster PDF" }).click(),
  ]);
  expect(roster.suggestedFilename()).toContain(
    `Staff meal roster_${month}.pdf`,
  );
  const pdf = await readFile(await roster.path());
  expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
});

test("shows each employee's staff meals on the monthly payroll page", async ({
  employee,
  page,
  staffOrder: { menuItemId, slug },
  storeAdmin,
}) => {
  const month = today().slice(0, 7);
  const item = page
    .getByRole("list", { name: "Employee" })
    .getByRole("listitem")
    .filter({ hasText: employee.name });

  await page.goto(
    `/en/attendance/payroll/statements?${new URLSearchParams({ month, organization: slug })}`,
  );
  await expect(item).toContainText("1 staff meal or drink has no recipe");

  const tea = await createIngredient(storeAdmin, slug, "Tea", {
    price: "3100",
  });
  await createRecipe(
    storeAdmin,
    slug,
    "Staff tea",
    { [tea.id]: "1000" },
    { menuItemId },
  );
  await page.reload();
  await expect(item).toContainText(
    "Staff meals and drinks cost TWD 3,100 (not part of pay)",
  );
  await expect(item).toContainText(
    "TWD 100 above the monthly meal limit, not deductible",
  );
  await expect(item).not.toContainText("has no recipe");
});

// 水合完成前的點擊不會有反應，所以重試到畫面出現為止
const clickUntilVisible = async (target: Locator, expected: Locator) => {
  await expect(async () => {
    if (!(await expected.isVisible())) await target.click({ timeout: 1_000 });
    await expect(expected).toBeVisible({ timeout: 1_000 });
  }).toPass();
};

test("lets an employee agree to sign the meal roster electronically and withdraw", async ({
  browser,
  employee,
  store,
}) => {
  const page = await newStaffPage(browser, employee);
  await page.goto(`/en/attendance/mine/shifts?organization=${store.slug}`);
  const agree = page.getByRole("button", {
    name: "Agree to sign electronically",
  });
  const withdraw = page.getByRole("button", { name: "Withdraw agreement" });

  await clickUntilVisible(agree, withdraw);
  await expect(page.getByText(/^You agreed on /)).toBeVisible();
  await page.reload();
  await clickUntilVisible(withdraw, agree);
  await expect(page.getByText(/^Withdrawn\./)).toBeVisible();
  await page.context().close();
});
