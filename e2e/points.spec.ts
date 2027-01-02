import {
  type APIRequestContext,
  type Page,
  expect,
  test,
} from "@playwright/test";
import { randomUUID } from "node:crypto";

import type { Coupon } from "@/types/coupons";
import type {
  OrganizationPointTransactionListResponse,
  PointReport,
  PointReportDetail,
} from "@/types/points";

import { registerCustomer } from "./accounts";
import { storageStateOf } from "./auth";
import { API_URL, getJson } from "./catalogItems";
import { confirmDialog, rowOf } from "./dialogs";
import { createCashOrder, moveOrderTo } from "./orders";
import { json } from "./staff";
import {
  listCookie,
  moveStoreOrder,
  openAllDay,
  placeCounterOrder,
} from "./storeOrders";
import { test as storeTest } from "./stores";

const POINTS_PATH = "/en/organizations/e2e-store/points";

const transactionsOf = async (request: APIRequestContext, email: string) => {
  const response = await request.get(
    `${API_URL}/api/organizations/e2e-store/point-transactions`,
    { params: { quickFilterValue: email } },
  );
  expect(response.ok()).toBe(true);
  const { data } =
    (await response.json()) as OrganizationPointTransactionListResponse;

  return data;
};

const balanceOf = async (request: APIRequestContext, email: string) =>
  (await transactionsOf(request, email)).reduce(
    (total, { points }) => total + points,
    0,
  );

const openPoints = (page: Page, email: string) =>
  page.goto(
    `${POINTS_PATH}?${new URLSearchParams({ quickFilterValue: email })}`,
  );

const submitAdjustment = async (page: Page, points: number, note: string) => {
  await page
    .getByRole("row")
    .getByRole("button", { name: "Adjust Cat Treats" })
    .first()
    .click();
  const dialog = page.getByRole("dialog", { name: "Adjust Cat Treats" });
  await dialog
    .getByRole("textbox", { name: "Cat Treats" })
    .fill(String(points));
  await dialog.getByRole("textbox", { name: "Reason" }).fill(note);
};

test("staff add and deduct a member's Cat Treats within their limit", async ({
  browser,
  playwright,
}) => {
  test.slow();

  const customer = await registerCustomer(playwright);
  const { id } = await createCashOrder(playwright, "E2E", {
    member: customer.request,
  });
  await moveOrderTo(playwright, id, "OrderProcessing");
  await customer.request.dispose();
  const { email } = customer;

  await test.step("a store admin adds and deducts up to 60", async () => {
    const context = await browser.newContext({
      storageState: storageStateOf("ADMIN"),
    });
    const page = await context.newPage();
    // 現金 TWD 100 的訂單，每 50 元 1 點
    await expect.poll(() => balanceOf(context.request, email)).toBe(2);

    await openPoints(page, email);
    await expect(rowOf(page, email)).toContainText("Earned from purchase");

    await submitAdjustment(page, 40, "E2E add");
    await expect(
      page.getByText(/Only owners can add and deduct more than 60 Cat Treats/),
    ).toBeVisible();
    await confirmDialog(page, "Adjust Cat Treats");
    await expect.poll(() => balanceOf(context.request, email)).toBe(42);

    await submitAdjustment(page, -20, "E2E deduct");
    await confirmDialog(page, "Adjust Cat Treats");
    await expect.poll(() => balanceOf(context.request, email)).toBe(22);

    await submitAdjustment(page, 1, "E2E over the limit");
    const dialog = page.getByRole("dialog", { name: "Adjust Cat Treats" });
    await dialog.getByRole("button", { name: "Confirm" }).click();
    await expect(
      page.getByText(
        /Only the store owner can add and deduct more than 60 Cat Treats/,
      ),
    ).toBeVisible();
    expect(await balanceOf(context.request, email)).toBe(22);
    await context.close();
  });

  await test.step("the owner adds more than 60", async () => {
    const context = await browser.newContext({
      storageState: storageStateOf("OWNER"),
    });
    const page = await context.newPage();
    await openPoints(page, email);
    await submitAdjustment(page, 100, "E2E owner");
    await confirmDialog(page, "Adjust Cat Treats");

    await expect.poll(() => balanceOf(context.request, email)).toBe(122);
    expect(await transactionsOf(context.request, email)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ note: "E2E owner", points: 100 }),
        expect.objectContaining({ note: "E2E deduct", points: -20 }),
      ]),
    );
    await context.close();
  });
});

test.describe("as a platform admin", () => {
  test.use({ storageState: storageStateOf("PLATFORM_ADMIN") });

  test("sets the accounting value and reads the monthly report", async ({
    isMobile,
    page,
  }) => {
    test.skip(isMobile, "全品牌共用一個設定，兩個 project 同時改會互蓋");

    const value = String(Math.ceil(Math.random() * 99) / 100);
    await page.goto("/en/points/settings");
    await expect(page.getByText("1 Cat Treat per NT$50 spent")).toBeVisible();
    const dialog = page.getByRole("dialog", {
      name: "Edit Cat Treat settings",
    });
    await expect(async () => {
      if (!(await dialog.isVisible()))
        await page
          .getByRole("button", { name: "Edit Cat Treat settings" })
          .click({ timeout: 1_000 });
      await expect(dialog).toBeVisible({ timeout: 1_000 });
    }).toPass();
    await dialog
      .getByRole("textbox", { name: "Accounting value per Cat Treat" })
      .fill(value);
    await confirmDialog(page, "Edit Cat Treat settings");
    await expect(page.getByText("Cat Treat settings updated")).toBeVisible();

    // 其他測試同時在發點，報表和 API 的數字要在同一輪讀到
    const row = rowOf(page, "E2E Store");
    await expect(async () => {
      await page.goto("/en/points/reports");
      await expect(
        page.getByText(`Accounting value per Cat Treat: ${value}`),
      ).toBeVisible();
      // 其他測試也會開店，門市多到要分頁
      await page.getByRole("button", { name: "Search", exact: true }).click();
      await page
        .getByPlaceholder("Please enter your search keywords")
        .fill("E2E Store");
      const month = new URL(
        (await row
          .getByRole("link", { name: "Store breakdown" })
          .getAttribute("href")) ?? "",
        page.url(),
      ).searchParams.get("month");
      const response = await page.request.get(`${API_URL}/api/point-reports`, {
        params: { month: month ?? "" },
      });
      const { rows } = (await response.json()) as PointReport;
      const store = rows.find(
        ({ organizationName }) => organizationName === "E2E Store",
      );
      await expect(row.locator('[data-field="earnedPoints"]')).toHaveText(
        (store?.earnedPoints ?? 0).toLocaleString("en"),
        { timeout: 1_000 },
      );
    }).toPass();

    await row.getByRole("link", { name: "Store breakdown" }).click();
    await page.waitForURL(/\/points\/reports\/[^/?]+\?month=/);
    await expect(
      page.getByRole("heading", { name: "E2E Store" }),
    ).toBeVisible();
    await expect(
      page.getByRole("columnheader", { name: "Counterpart store" }),
    ).toBeVisible();
  });
});

storeTest(
  "shows the Cat Treats earned at one store and used at another from both sides",
  async ({ otherStore, page, playwright, store, storeAdmin }) => {
    storeTest.slow();

    // 點數先賺的先用，用新的會員才不會扣到其他測試賺的
    const { email, request: member } = await registerCustomer(playwright);
    for (const { id, name, slug } of [store, otherStore])
      await openAllDay(storeAdmin, { id, name, slug });
    const { menuItemId } = await listCookie(storeAdmin, store.slug, "1000");
    const other = await listCookie(storeAdmin, otherStore.slug, "100");

    const complete = (slug: string, orderId: string) =>
      moveStoreOrder(
        storeAdmin,
        slug,
        orderId,
        "OrderProcessing",
        "OrderPickupAvailable",
        "OrderDelivered",
      );

    // 在第一間賺 40 點，換成 30 點的券，到另一間用掉
    const pointsCost = 30;
    const earned = await placeCounterOrder(playwright, storeAdmin, store.slug, {
      email,
      member,
      menuItemId,
    });
    await complete(store.slug, earned.id);
    const coupon = await json<Coupon>(
      await storeAdmin.post(`${API_URL}/api/coupons`, {
        data: {
          code: `E2E-${randomUUID().slice(0, 8).toUpperCase()}`,
          discountType: "fixed",
          discountValue: 20,
          pointsCost,
        },
      }),
    );
    // 付款後才發點
    await expect(async () =>
      json(
        await member.post(`${API_URL}/api/users/me/points/redeem`, {
          data: { couponId: coupon.id, pointsCost },
        }),
      ),
    ).toPass();
    const used = await placeCounterOrder(
      playwright,
      storeAdmin,
      otherStore.slug,
      {
        discountCode: coupon.code,
        email,
        member,
        menuItemId: other.menuItemId,
      },
    );
    await member.dispose();
    await complete(otherStore.slug, used.id);

    // 其他測試會改每點的記帳金額，畫面和 API 要在同一輪讀到
    for (const [shown, counterpart, there, here] of [
      [store, otherStore, pointsCost, 0],
      [otherStore, store, 0, pointsCost],
    ] as const)
      await expect(async () => {
        await page.goto(`/en/points/reports/${shown.id}`);
        await expect(
          page.getByRole("heading", { name: shown.name }),
        ).toBeVisible();
        const month = new Date()
          .toLocaleDateString("sv", { timeZone: "Asia/Taipei" })
          .slice(0, 7);
        const { rows } = await getJson<PointReportDetail>(
          storeAdmin,
          `${API_URL}/api/point-reports/${shown.id}?month=${month}`,
        );
        expect(rows).toHaveLength(1);

        const row = rowOf(page, counterpart.name);
        for (const [field, value] of [
          ["usedThereFromHerePoints", there],
          ["usedHereFromTherePoints", here],
          ["netPoints", there - here],
          ["netAmount", rows[0].netAmount],
        ] as const)
          if (value !== null)
            await expect(row.locator(`[data-field="${field}"]`)).toHaveText(
              value.toLocaleString("en"),
              { timeout: 1_000 },
            );
      }).toPass();
  },
);
