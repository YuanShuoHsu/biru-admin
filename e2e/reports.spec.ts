import { type Page, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

import type { CreateCouponDto } from "@/types/coupons";
import type { ReferralReport } from "@/types/reports";

import { registerCustomer } from "./accounts";
import { storageStateOf } from "./auth";
import { API_URL, getJson } from "./catalogItems";
import {
  confirmDialog,
  fillDate,
  openDialog,
  openFromRow,
  rowOf,
} from "./dialogs";
import { exportCsv } from "./pages";
import { test } from "./sales";
import { json } from "./staff";
import {
  listCookie,
  moveStoreOrder,
  openAllDay,
  placeCounterOrder,
} from "./storeOrders";

const openReport = (page: Page, slug: string, tab: string) =>
  page.goto(`/en/reports?${new URLSearchParams({ organization: slug, tab })}`);

const cardOf = (page: Page, title: string) =>
  page
    .locator(".MuiCard-root")
    .filter({ has: page.getByRole("heading", { exact: true, name: title }) });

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

test("reports sales by item and payment method and exports them", async ({
  page,
  salesStore: { slug },
}) => {
  await openReport(page, slug, "sales");
  await expect(page.getByText("Orders 1", { exact: true })).toBeVisible();
  await expect(page.getByText("Revenue NT$210", { exact: true })).toBeVisible();
  await expect(
    page.getByText("Net sales NT$210", { exact: true }),
  ).toBeVisible();

  await chooseOption(page, "Group by", "Item");
  await expect(rowOf(page, "Cookie")).toContainText("NT$210");
  const lines = await exportCsv(page);
  // 標題、品項、合計
  expect(lines).toHaveLength(3);
  expect(lines[1]).toContain("Cookie");
  expect(lines[1]).toContain("210");

  await chooseOption(page, "Group by", "Payment method");
  await expect(rowOf(page, "Cash")).toContainText("NT$210");

  await page.getByRole("button", { name: "Yesterday" }).click();
  await expect(page.getByText("Orders 0", { exact: true })).toBeVisible();
});

test("compares stores side by side and exports them", async ({
  page,
  salesStore: { name, slug },
}) => {
  await openReport(page, slug, "storeSales");
  // 其他測試也在開門市，用搜尋避免排到第二頁
  const search = page
    .getByPlaceholder("Please enter your search keywords")
    .first();
  await expect(async () => {
    if (!(await search.isVisible()))
      await page
        .getByRole("button", { name: "Search", exact: true })
        .first()
        .click({ timeout: 1_000 });
    await search.fill(name, { timeout: 1_000 });
    await expect(rowOf(page, name)).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await expect(rowOf(page, name)).toContainText("NT$210");
  await expect(
    page.getByRole("columnheader", { name: /^e2e-/ }).first(),
  ).toBeAttached();

  // 網路慢時連續選兩個，第二個不能把第一個蓋掉
  await page.route(
    ({ pathname }) => pathname === "/en/reports",
    async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 2_000));
      await route.continue();
    },
  );
  await chooseOption(page, "Group by", "Item");
  await chooseOption(page, "Compare by", "Quantity");
  await expect(page).toHaveURL(
    ({ searchParams }) =>
      searchParams.get("groupBy") === "menuItem" &&
      searchParams.get("metric") === "quantity",
  );
  await expect(rowOf(page, "Cookie").first()).toBeVisible();

  const lines = await exportCsv(page);
  expect(lines).toContainEqual(
    expect.stringMatching(`^Cookie,${name},1,2,0,210`),
  );
  expect(lines).toContainEqual(expect.stringMatching(`^Total,${name},1,`));

  await chooseOption(page, "Group by", "Payment method");
  await expect(page.getByRole("combobox", { name: "Compare by" })).toHaveText(
    "Net sales",
  );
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
  await expect(page.getByText(/^Expired 1 time/)).toContainText("NT$5");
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
  await expect(row).toContainText("NT$9,000");

  // 未稅營業額 200、成本 20，毛利率 90%：9000 / 0.9 = 10000，加回 5% 稅是 10500
  await openReport(page, slug, "breakEven");
  await expect(
    page.getByText("Break-even revenue NT$10,500", { exact: true }),
  ).toBeVisible();
  const target = page.getByRole("textbox", {
    name: "Target after-tax profit (monthly)",
  });
  await target.fill("1000");
  await target.press("Enter");
  await expect(page.getByText(/^Revenue for target profit NT\$/)).toBeVisible();
  await expect(rowOf(page, "Cookie")).toContainText("NT$180");

  await page.goto(`/en/dashboard/stats?organization=${slug}`);
  const breakEven = cardOf(page, "Break-even revenue");
  await expect(breakEven).toContainText("NT$10,500");
  await expect(breakEven).toContainText("NT$210 reached this month");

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
  await expect(rowOf(page, email)).toContainText("NT$210");
  await chooseOption(page, "Period", "All time");
  await expect(rowOf(page, email)).toContainText("NT$210");

  // 其他測試的會員也在全品牌的榜上，用搜尋找
  await chooseOption(page, "Scope", "Whole brand");
  await expect(page).toHaveURL(/scope=brand/);
  const lines = await exportCsv(page);
  expect(lines.some((line) => line.includes(email))).toBe(true);
});

test("marks the store's first customer and keeps the milestone record", async ({
  page,
  salesStore: { orderNumber, slug },
  storeAdmin,
}) => {
  const {
    user: { email },
  } = await getJson<{ user: { email: string } }>(
    storeAdmin,
    `${API_URL}/api/auth/get-session`,
  );
  await page.goto(`/en/orders/board?organization=${slug}`);
  await expect(page.getByText("Customer No. 1 at this store")).toBeVisible();

  await openReport(page, slug, "customers");
  await page.getByRole("link", { name: "Milestone records" }).click();
  const row = rowOf(page, email).first();
  await expect(row).toContainText("Valid");
  await row.getByRole("button", { name: "View order history" }).click();
  await expect(
    page.getByRole("dialog", { name: `History of order ${orderNumber}` }),
  ).toContainText("→");
});

test("sets the store's leaderboard and milestone rewards", async ({
  page,
  salesStore: { id, slug },
  storeAdmin,
}) => {
  const code = `E2E-${randomUUID().slice(0, 8).toUpperCase()}`;
  await json(
    await storeAdmin.post(`${API_URL}/api/coupons`, {
      data: {
        applicableOrganizationIds: [id],
        code,
        discountType: "fixed",
        discountValue: 30,
      } satisfies Partial<CreateCouponDto>,
    }),
  );
  await openReport(page, slug, "customers");
  await page.getByRole("link", { name: "Reward settings" }).click();
  await expect(page.getByText("No rewards set").first()).toBeVisible();

  // 平台管理者會同時看到全品牌和這家店的設定，店的排在後面
  const title = "Edit reward settings (This store)";
  const dialog = page.getByRole("dialog", { name: title });
  await expect(async () => {
    if (!(await dialog.isVisible()))
      await page
        .getByRole("button", { name: "Edit reward settings", exact: true })
        .last()
        .click({ timeout: 1_000 });
    await expect(dialog).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await dialog.getByRole("button", { name: "Add rank" }).click();
  await dialog.getByRole("textbox", { name: "Top ranks" }).fill("3");
  await dialog
    .getByRole("textbox", { name: "Number of Cat Treats" })
    .fill("50");
  await dialog.getByRole("button", { name: "Add milestone" }).click();
  await dialog.getByRole("combobox", { name: "Reward" }).last().click();
  await page.getByRole("option", { exact: true, name: "Coupon" }).click();
  await dialog.getByRole("combobox", { name: "Coupon" }).last().click();
  await page.getByRole("option", { exact: true, name: code }).click();
  await confirmDialog(page, title);

  await expect(page.getByText("Top 3: 50 Cat Treats")).toBeVisible();
  await expect(page.getByText(`Customer No. 1: ${code}`)).toBeVisible();
});

test("opens the referral program and shows its results", async ({
  page,
  salesStore: { slug },
  storeAdmin,
}) => {
  const code = `E2E-${randomUUID().slice(0, 8).toUpperCase()}`;
  await json(
    await storeAdmin.post(`${API_URL}/api/coupons`, {
      data: {
        code,
        discountType: "fixed",
        discountValue: 20,
        isPublic: false,
        newCustomerOnly: true,
      } satisfies Partial<CreateCouponDto>,
    }),
  );

  await openReport(page, slug, "customers");
  await page.getByRole("link", { name: "Referrals" }).click();
  const title = "Edit program settings";
  const dialog = await openDialog(page, title);
  await chooseOption(page, "Friend's first-order coupon", code);
  await dialog
    .getByRole("textbox", { name: "Number of Cat Treats" })
    .fill("50");
  await confirmDialog(page, title);

  await expect(page.getByText("Open", { exact: true })).toBeVisible();
  await expect(page.getByText(code, { exact: true })).toBeVisible();
  await expect(page.getByText("50 Cat Treats")).toBeVisible();
  await expect(page.getByText("Friends joined")).toBeVisible();
});

test("counts a referred friend's first order in the month's results", async ({
  browser,
  page,
  playwright,
  store,
  storeAdmin,
}) => {
  test.slow();

  const referrerPoints = 50;
  const { id: referredCouponId } = await json<{ id: string }>(
    await storeAdmin.post(`${API_URL}/api/coupons`, {
      data: {
        code: `E2E-${randomUUID().slice(0, 8).toUpperCase()}`,
        discountType: "fixed",
        discountValue: 20,
        isPublic: false,
        newCustomerOnly: true,
      } satisfies Partial<CreateCouponDto>,
    }),
  );
  await json(
    await storeAdmin.put(`${API_URL}/api/referral-settings`, {
      data: {
        isEnabled: true,
        monthlyRewardLimit: 10,
        referredCouponId,
        referrerPoints,
        referrerRewardType: "points",
      },
    }),
  );
  const month = new Date()
    .toLocaleDateString("sv", { timeZone: "Asia/Taipei" })
    .slice(0, 7);
  const readReport = () =>
    getJson<ReferralReport>(
      storeAdmin,
      `${API_URL}/api/referral-reports?month=${month}`,
    );
  const before = await readReport();

  await openAllDay(storeAdmin, store);
  const { menuItemId } = await listCookie(storeAdmin, store.slug, "100");
  const { referral } = await getJson<{ referral: { code: string } }>(
    storeAdmin,
    `${API_URL}/api/users/me/referral`,
  );
  const friend = await registerCustomer(playwright);
  const bound = await friend.request.post(`${API_URL}/api/users/me/referral`, {
    data: { code: referral.code },
  });
  expect(bound.ok(), await bound.text()).toBe(true);
  // 另一個測試也會改首單券，用朋友實際拿到的那張
  const [{ coupon }] = await getJson<{ coupon: { code: string } }[]>(
    friend.request,
    `${API_URL}/api/organizations/${store.slug}/coupons/mine`,
  );
  const { id } = await placeCounterOrder(playwright, storeAdmin, store.slug, {
    discountCode: coupon.code,
    email: friend.email,
    member: friend.request,
    menuItemId,
  });
  await friend.request.dispose();
  await moveStoreOrder(
    storeAdmin,
    store.slug,
    id,
    "OrderProcessing",
    "OrderPickupAvailable",
    "OrderDelivered",
  );
  await expect
    .poll(async () => (await readReport()).points - before.points)
    .toBeGreaterThanOrEqual(referrerPoints);
  const after = await readReport();
  for (const field of ["referred", "converted", "rewarded"] as const)
    expect(after[field] - before[field]).toBeGreaterThanOrEqual(1);

  // 其他測試也會推薦好友，畫面和 API 的數字要在同一輪讀到
  await expect(async () => {
    await page.goto(`/en/reports/referrals?organization=${store.slug}`);
    await expect(
      page.getByRole("row", { name: `${store.name} 1 NT$20` }),
    ).toBeVisible();
    const report = await readReport();
    for (const [label, value] of [
      ["Friends joined", report.referred],
      ["Made a first purchase", report.converted],
      ["Rewards earned by referrers", report.rewarded],
      ["Cat Treats issued", report.points],
      ["Coupons issued", report.coupons],
    ])
      await expect(
        page.getByText(String(label), { exact: true }).locator(".."),
      ).toHaveText(`${label}${value}`, { timeout: 1_000 });
  }).toPass();

  // 店主只看得到自己門市的
  const owner = await browser.newPage({
    storageState: storageStateOf("OWNER"),
  });
  await owner.goto("/en/reports/referrals");
  await expect(
    owner.getByRole("row", { name: /^E2E Store \d+ NT\$/ }),
  ).toBeVisible();
  await expect(owner.getByText(store.name)).toHaveCount(0);
  await expect(owner.getByText("Friends joined")).toHaveCount(0);
  await owner.close();
});

test("shows the store's sales on the dashboard for the chosen period", async ({
  page,
  salesStore: { slug },
}) => {
  await page.goto(`/en/dashboard/stats?organization=${slug}`);
  const card = (title: string) => cardOf(page, title);
  await expect(card("Revenue, Last 30 days")).toContainText("NT$210");
  await expect(card("Revenue, Last 30 days")).toContainText("1 order");
  await expect(card("Revenue, Last 30 days")).toContainText(/\d{2}\/\d{2}/);
  await expect(card("Average Order Value")).toContainText("NT$210");
  await expect(card("Total Orders")).toContainText("Last 30 days +1");
  await expect(card("Top Items")).toContainText("Cookie");
  await expect(card("Break-even revenue")).toContainText("Not available yet");

  await page.getByRole("button", { name: "Yesterday" }).click();
  await expect(card("Revenue, Yesterday")).toContainText("NT$0");
  await expect(card("Total Orders")).toContainText("Yesterday +0");

  await page.getByRole("tab", { name: "Today's work" }).click();
  await expect(card("Orders to Handle")).toContainText("Preparing");
  await expect(card("Low-Stock Ingredients")).toBeVisible();
  await expect(card("Total Orders")).toHaveCount(0);

  // 每日摘要信的連結
  await page.goto(`/en/dashboard?organization=${slug}&range=yesterday`);
  await expect(page).toHaveURL(/\/en\/dashboard\/stats\?/);
  await expect(card("Revenue, Yesterday")).toContainText("NT$0");
});
