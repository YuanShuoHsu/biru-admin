import { type Page, expect } from "@playwright/test";
import { createHmac, randomInt } from "node:crypto";

import type { DeliveryPlatformStore } from "@/types/organizations";

import { API_URL, getJson } from "./catalogItems";
import { openDialog } from "./dialogs";
import { json } from "./staff";
import { listCookie, moveStoreOrder, openAllDay } from "./storeOrders";
import { test } from "./stores";

const { FOODPANDA_WEBHOOK_SECRET = "" } = process.env;

test.skip(
  !FOODPANDA_WEBHOOK_SECRET,
  "biru-api has no foodpanda credentials, so the feature is off",
);

// foodpanda 以 HS512 簽章的 JWT 送單，由測試扮演
const foodpandaToken = () => {
  const encode = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const body = `${encode({ alg: "HS512" })}.${encode({ service: "middleware" })}`;

  return `${body}.${createHmac("sha512", FOODPANDA_WEBHOOK_SECRET)
    .update(body)
    .digest("base64url")}`;
};

const orderCard = (page: Page, orderNumber: string) =>
  page.locator(".MuiCard-root").filter({
    has: page.getByRole("heading", { exact: true, name: orderNumber }),
  });

test("labels a foodpanda order for the staff and counts its commission", async ({
  page,
  playwright,
  store,
  storeAdmin,
}) => {
  test.slow();

  await openAllDay(storeAdmin, store);
  const { menuItemId } = await listCookie(storeAdmin, store.slug, "200");

  await page.goto(`/en/organizations/${store.slug}/delivery-platforms`);
  await expect(page.getByText("Not synced yet")).toBeVisible();
  const dialog = await openDialog(page, "Edit foodpanda settings");
  await dialog
    .getByRole("textbox", { name: "Store ID on the platform" })
    .fill(store.slug);
  await dialog
    .getByRole("textbox", { name: "Platform commission" })
    .fill("30.5");
  await dialog
    .getByRole("switch", { name: "Take orders from this platform" })
    .check();
  await dialog.getByRole("button", { name: "Confirm" }).click();
  await expect(
    page.getByText("Updated delivery platform settings"),
  ).toBeVisible();
  await expect(page.getByText("30.5%", { exact: true })).toBeVisible();

  await test.step("tells the admin when the menu did not reach the platform", async () => {
    // 測試環境的 foodpanda 網址沒有人接，菜單一定送不到
    await expect
      .poll(async () => {
        const stores = await getJson<DeliveryPlatformStore[]>(
          storeAdmin,
          `${API_URL}/api/organizations/${store.id}/delivery-platforms`,
        );

        return stores.find(({ platform }) => platform === "Foodpanda")
          ?.menuSyncError;
      })
      .toBeTruthy();
    await page.reload();
    // 串流中的頁面會短暫留一份隱藏的內容
    await expect(
      page
        .getByText(/^The menu didn’t reach the platform/)
        .filter({ visible: true }),
    ).toBeVisible();
  });

  const shortCode = String(randomInt(100_000, 999_999));
  const foodpanda = await playwright.request.newContext();
  const {
    remoteResponse: { remoteOrderId },
  } = await json<{ remoteResponse: { remoteOrderId: string } }>(
    await foodpanda.post(
      `${API_URL}/api/delivery-platforms/foodpanda/order/${store.slug}`,
      {
        data: {
          code: `e2e-${shortCode}`,
          customer: { firstName: "E2E" },
          products: [
            {
              name: "Cookie",
              quantity: "1",
              remoteCode: menuItemId,
              unitPrice: "200",
            },
          ],
          shortCode,
          token: `e2e-${shortCode}`,
        },
        headers: { authorization: `Bearer ${foodpandaToken()}` },
      },
    ),
  );
  await foodpanda.dispose();

  const orderNumber = `FP-${shortCode}`;
  await page.goto(`/en/orders/kitchen?organization=${store.slug}`);
  await expect(
    orderCard(page, orderNumber).getByText("foodpanda", { exact: true }),
  ).toBeVisible();

  await page.goto(`/en/orders/board?organization=${store.slug}`);
  await expect(
    page.getByRole("heading", { exact: true, name: orderNumber }),
  ).toBeVisible();
  await expect(page.getByText("foodpanda", { exact: true })).toBeVisible();

  // 還有訂單沒完成的門市不能停業
  await moveStoreOrder(
    storeAdmin,
    store.slug,
    remoteOrderId,
    "OrderPickupAvailable",
    "OrderDelivered",
  );

  await page.goto(
    `/en/reports?${new URLSearchParams({ organization: store.slug, tab: "breakEven" })}`,
  );
  await expect(
    page.getByText("of which platform commission (estimate) NT$61", {
      exact: true,
    }),
  ).toBeVisible();
});
