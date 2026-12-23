import { type Page, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

import type { StoreCatalogItemListResponse } from "@/types/catalog";

import { postAuth } from "./accounts";
import { API_URL, getJson } from "./catalogItems";
import {
  confirmDialog,
  fillDate,
  openDialog,
  openFromRow,
  rowOf,
} from "./dialogs";
import { createIngredient, createRecipe } from "./ingredients";
import { json } from "./staff";
import { type StoreFixture, test as storeTest } from "./stores";

// 含稅 105 元的 Cookie 賣出兩份並付現，一份用 100 公克、成本 10 元的食材
const test = storeTest.extend<{ salesStore: StoreFixture }>({
  salesStore: async ({ playwright, store, storeAdmin }, provide) => {
    const storeUrl = `${API_URL}/api/organizations/${store.slug}`;
    await json(
      await postAuth(storeAdmin, "organization/update", {
        data: { openingHours: "Mo-Su 00:00-00:00" },
        organizationId: store.id,
      }),
    );
    const {
      data: [{ id: catalogItemId }],
    } = await getJson<StoreCatalogItemListResponse>(
      storeAdmin,
      `${storeUrl}/catalog?quickFilterValue=Cookie`,
    );
    const { id: menuItemId } = await json<{ id: string }>(
      await storeAdmin.post(`${storeUrl}/menu-items`, {
        data: { catalogItemId, offer: { price: "105" } },
      }),
    );
    const flour = await createIngredient(storeAdmin, store.slug, "Flour");
    await createRecipe(
      storeAdmin,
      store.slug,
      "Cookie",
      { [flour.id]: "100" },
      { menuItemId },
    );
    await json(
      await storeAdmin.post(`${API_URL}/api/ingredients/${flour.id}/waste`, {
        data: { quantity: "50", wasteReason: "expired" },
      }),
    );

    // 掃 QR code 的點餐資格是 cookie，下單的會員用自己的 context
    const customer = await playwright.request.newContext({
      storageState: await storeAdmin.storageState(),
    });
    const { token } = await getJson<{ token: string }>(
      storeAdmin,
      `${storeUrl}/order-modes/counter/token`,
    );
    const scanned = await customer.get(`${storeUrl}/order-qr`, {
      maxRedirects: 0,
      params: { mode: "counter", modeToken: token },
    });
    expect(scanned.status()).toBe(303);
    const { id: orderId } = await json<{ id: string }>(
      await customer.post(`${storeUrl}/orders`, {
        data: {
          customer: { name: "Guest", telephone: "+886912345678" },
          invoice: { type: "personal" },
          items: [{ addOns: [], menuItemId, modifiers: {}, quantity: 2 }],
          mode: "counter",
          payment: "Cash",
        },
      }),
    );
    await customer.dispose();
    for (const status of [
      "OrderProcessing",
      "OrderPickupAvailable",
      "OrderDelivered",
    ])
      await json(
        await storeAdmin.patch(`${storeUrl}/orders/transitions/${status}`, {
          data: { orderIds: [orderId] },
        }),
      );

    await provide(store);
  },
});

const openReport = (page: Page, slug: string, tab: string) =>
  page.goto(`/en/reports?${new URLSearchParams({ organization: slug, tab })}`);

const chooseOption = async (page: Page, label: string, option: string) => {
  const choice = page.getByRole("option", { name: option, exact: true });
  await expect(async () => {
    if (!(await choice.isVisible()))
      await page
        .getByRole("combobox", { name: label })
        .click({ timeout: 1_000 });
    await expect(choice).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await choice.click();
};

const exportCsv = async (page: Page) => {
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Export CSV" }).click(),
  ]);

  return (await readFile(await download.path(), "utf8")).trim().split(/\r?\n/);
};

test("reports sales by item and payment method and exports them", async ({
  page,
  salesStore: { slug },
}) => {
  await openReport(page, slug, "sales");
  await expect(page.getByText("Orders 1", { exact: true })).toBeVisible();
  await expect(
    page.getByText("Revenue TWD 210", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Net sales TWD 210", { exact: true }),
  ).toBeVisible();

  await chooseOption(page, "Group by", "Item");
  await expect(rowOf(page, "Cookie")).toContainText("TWD 210");
  const lines = await exportCsv(page);
  expect(lines).toHaveLength(2);
  expect(lines[1]).toContain("Cookie");
  expect(lines[1]).toContain("210");

  await chooseOption(page, "Group by", "Payment method");
  await expect(rowOf(page, "Cash")).toContainText("TWD 210");

  await page.getByRole("button", { name: "Yesterday" }).click();
  await expect(page.getByText("Orders 0", { exact: true })).toBeVisible();
});

test("reports what the stock should have used and what was wasted", async ({
  page,
  salesStore: { slug },
}) => {
  await openReport(page, slug, "inventory");

  // 期初 5000，賣兩份用 200，報廢 50；右邊的欄位畫面放不下時不會畫出來，從匯出檔看
  await expect(
    rowOf(page, "Flour").getByRole("gridcell", { exact: true, name: "5,000" }),
  ).toBeVisible();
  await expect(page.getByText(/^Expired 1 time/)).toContainText("TWD 5");
  const [, line] = await exportCsv(page);
  for (const amount of ["5000", "200", "50", "4750"])
    expect(line).toContain(amount);
});

test("works out the break-even revenue from the fixed costs", async ({
  page,
  salesStore: { slug },
}) => {
  await page.goto(`/en/reports/operating-costs?organization=${slug}`);
  const month = new Date().toLocaleDateString("en-CA", {
    month: "2-digit",
    timeZone: "Asia/Taipei",
    year: "numeric",
  });
  const [year, monthNumber] = month.split("-");
  const created = await openDialog(page, "Add fixed cost");
  await created.getByRole("combobox", { name: "Category" }).click();
  await page.getByRole("option", { name: "Water" }).click();
  await fillDate(page, created, "Effective from", `${monthNumber}${year}`);
  await created.getByRole("textbox", { name: "Monthly amount" }).fill("5000");
  await created.getByRole("checkbox", { name: "Has a tax invoice" }).uncheck();
  await created.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByText("Fixed cost added")).toBeVisible();

  const row = rowOf(page, "Water");
  const edited = await openFromRow(page, row, "Edit fixed cost");
  await edited.getByRole("textbox", { name: "Monthly amount" }).fill("9000");
  await edited.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByText("Fixed cost updated")).toBeVisible();
  await expect(row).toContainText("TWD 9,000");

  // 未稅營業額 200、成本 20，毛利率 90%：9000 / 0.9 = 10000，加回 5% 稅是 10500
  await openReport(page, slug, "breakEven");
  await expect(
    page.getByText("Break-even revenue TWD 10,500", { exact: true }),
  ).toBeVisible();
  const target = page.getByRole("textbox", {
    name: "Target after-tax profit (monthly)",
  });
  await target.fill("1000");
  await target.press("Enter");
  await expect(page.getByText(/^Revenue for target profit TWD/)).toBeVisible();
  await expect(rowOf(page, "Cookie")).toContainText("TWD 180");

  await page.goto(`/en/reports/operating-costs?organization=${slug}`);
  await openFromRow(page, row, "Delete fixed cost");
  await confirmDialog(page, "Delete fixed cost");
  await expect(page.getByText("Fixed cost deleted")).toBeVisible();
  await expect(row).toHaveCount(0);
});

test("ranks items by profitability and lists orders without an invoice", async ({
  page,
  salesStore: { slug },
}) => {
  await openReport(page, slug, "menuEngineering");
  await expect(rowOf(page, "Cookie")).toContainText("Star");

  await openReport(page, slug, "invoices");
  const period = page.getByRole("combobox", { name: "Invoice period" });
  await expect(async () => {
    if (!(await page.getByRole("option").first().isVisible()))
      await period.click({ timeout: 1_000 });
    await page.getByRole("option").first().click({ timeout: 1_000 });
  }).toPass();
  await expect(page.getByText("1 order needs attention")).toBeVisible();
  await expect(
    page.getByRole("gridcell", { name: "No invoice issued" }),
  ).toBeVisible();
  expect((await exportCsv(page)).length).toBeGreaterThan(1);
});

test("ranks customers by spending in the store and across the brand", async ({
  page,
  salesStore: { slug },
  storeAdmin,
}) => {
  const {
    user: { email },
  } = await getJson<{ user: { email: string } }>(
    storeAdmin,
    `${API_URL}/api/auth/get-session`,
  );
  await openReport(page, slug, "customers");
  await expect(rowOf(page, email)).toContainText("TWD 210");
  await chooseOption(page, "Period", "All time");
  await expect(rowOf(page, email)).toContainText("TWD 210");

  // 其他測試的會員也在全品牌的榜上，用搜尋找
  await chooseOption(page, "Scope", "Whole brand");
  await expect(page).toHaveURL(/scope=brand/);
  const lines = await exportCsv(page);
  expect(lines.some((line) => line.includes(email))).toBe(true);
});

test("shows the store's sales on the dashboard for the chosen period", async ({
  page,
  salesStore: { slug },
}) => {
  await page.goto(`/en/dashboard?organization=${slug}`);
  const card = (title: string) =>
    page.locator(".MuiCard-root").filter({
      has: page.getByRole("heading", { exact: true, name: title }),
    });
  await expect(card("Revenue")).toContainText("TWD 210");
  await expect(card("Average Order Value")).toContainText("TWD 210");
  await expect(card("Total Orders")).toContainText("Last 30 days +1");
  await expect(card("Top Items")).toContainText("Cookie");
  await expect(card("Break-even revenue")).toContainText("Not available yet");

  await page.getByRole("button", { name: "Yesterday" }).click();
  await expect(card("Revenue")).toContainText("TWD 0");
  await expect(card("Total Orders")).toContainText("Yesterday +0");
});
