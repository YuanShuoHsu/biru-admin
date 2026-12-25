import { type APIRequestContext, type Page, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

import type { components } from "@/types/api";

import { storageStateOf } from "./auth";
import { STORE_URL, getJson, test } from "./catalogItems";
import { confirmDialog, fillDate, openFromRow } from "./dialogs";
import { notifyPayment } from "./ecpay";
import { createPickupOrder } from "./orders";

const DAY = 24 * 60 * 60 * 1000;

const newCustomerName = () => `E2E ${randomUUID().slice(0, 8)}`;

// 門市在台北；sv-SE 的日期格式就是 YYYY-MM-DD
const taipeiDate = (days: number) =>
  new Date(Date.now() + days * DAY).toLocaleDateString("sv-SE", {
    timeZone: "Asia/Taipei",
  });

const statusOf = async (request: APIRequestContext, orderId: string) =>
  (
    await getJson<components["schemas"]["OrderResponseDto"]>(
      request,
      `${STORE_URL}/orders/${orderId}`,
    )
  ).orderStatus;

const openOrders = (page: Page, customerName: string) =>
  page.goto(
    `/en/orders/list?${new URLSearchParams({ quickFilterValue: customerName })}`,
  );

const openOrderDetails = async (page: Page, customerName: string) => {
  await openOrders(page, customerName);
  await page
    .getByRole("row")
    .filter({ hasText: customerName })
    .getByRole("button", { name: "View order details" })
    .click();

  return page.getByRole("dialog", { name: "View order details" });
};

test.use({ storageState: storageStateOf("OWNER") });

test.describe("ECPay payment notices", () => {
  test("shows a payment that doesn't match the order total", async ({
    page,
    request,
  }) => {
    const customerName = newCustomerName();
    const order = await createPickupOrder(request, customerName, taipeiDate(1));
    expect(await notifyPayment(request, order, { amount: "99" })).toBe("1|OK");

    // 金額不符的錢不算這張訂單付過，等著退回
    expect(await statusOf(page.request, order.id)).toBe("OrderPaymentDue");
    const details = await openOrderDetails(page, customerName);
    await expect(details.getByText("Payment notifications")).toBeVisible();
    await expect(details.getByText(/ECPay payment notice/)).toBeVisible();
    await expect(details.getByText("Refund pending")).toBeVisible();
  });

  test("flags a forged payment notice to the staff", async ({
    page,
    request,
  }) => {
    const customerName = newCustomerName();
    const order = await createPickupOrder(request, customerName, taipeiDate(1));
    await notifyPayment(request, order, { amount: "100", forged: true });

    expect(await statusOf(page.request, order.id)).toBe("OrderPaymentDue");
    const details = await openOrderDetails(page, customerName);
    await expect(details.getByText("Signature check failed")).toBeVisible();
    await details.press("Escape");

    await page.getByRole("button", { name: /needing attention/ }).click();
    await expect(
      page
        .getByRole("dialog", { name: "Needs attention" })
        .getByText("ECPay notification failed verification or processing")
        .first(),
    ).toBeVisible();
  });
});

test("records a wallet payment that the owner refunds in the ECPay portal", async ({
  page,
  request,
}) => {
  const customerName = newCustomerName();
  const order = await createPickupOrder(request, customerName, taipeiDate(1));
  expect(await notifyPayment(request, order, { amount: "100" })).toBe("1|OK");
  expect(await statusOf(page.request, order.id)).toBe("OrderProcessing");

  await openOrders(page, customerName);
  const dialog = await openFromRow(
    page,
    page.getByRole("row").filter({ hasText: customerName }),
    "Refund",
  );
  // 街口不能線上退款，錢要另外到綠界後台退
  await expect(
    dialog.getByText(/^ECPay does not support online refunds/),
  ).toBeVisible();
  await dialog.getByRole("combobox", { name: "Cookie" }).click();
  await page.getByRole("option", { exact: true, name: "2" }).click();
  await expect(dialog.getByText("TWD 100", { exact: true })).toBeVisible();
  await dialog.getByRole("combobox", { name: "Refund reason" }).click();
  await page.getByRole("option", { name: "Customer cancelled" }).click();
  await dialog.getByRole("textbox", { name: "Note" }).fill("Called in");
  await confirmDialog(page, "Refund");
  await expect(
    page.getByText(`Refunded TWD 100 for order ${order.orderNumber}`),
  ).toBeVisible();
  expect(await statusOf(page.request, order.id)).toBe("OrderReturned");

  const details = await openOrderDetails(page, customerName);
  for (const text of [
    "Full refund",
    "Refunded manually",
    /Customer cancelled/,
    /Called in/,
  ])
    await expect(details.getByText(text).first()).toBeVisible();
});

test("cancels the orders of a day the store closes", async ({
  isMobile,
  page,
  request,
}) => {
  test.skip(isMobile, "門市共用公休日，兩個 project 同時改會互蓋");
  test.slow();

  const date = taipeiDate(3);
  const [year, month, day] = date.split("-");
  const customerName = newCustomerName();
  const { id, orderNumber } = await createPickupOrder(
    request,
    customerName,
    date,
  );

  await page.goto("/en/organizations/e2e-store/special-hours");
  const adding = page.getByRole("dialog", { name: "Add special hours" });
  await expect(async () => {
    if (!(await adding.isVisible()))
      await page
        .getByRole("button", { name: "Add special hours" })
        .click({ timeout: 1_000 });
    await expect(adding).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await fillDate(page, adding, "Start date", `${month}${day}${year}`);
  await fillDate(page, adding, "End date", `${month}${day}${year}`);
  await adding.getByRole("switch", { name: "Closed all day" }).check();
  await adding.getByRole("textbox", { name: "Note" }).fill("E2E typhoon");
  await adding.getByRole("button", { name: "Confirm" }).click();

  const affected = page.getByRole("dialog", {
    name: "Special hours affect the following",
  });
  await expect(affected.getByText("Unpaid orders (1)")).toBeVisible();
  await expect(affected.getByText(customerName)).toBeVisible();
  await affected.getByRole("button", { name: "Cancel and notify" }).click();

  const results = page.getByRole("dialog", { name: "Results" });
  await expect(results.getByText(`${orderNumber}: Cancelled`)).toBeVisible();
  expect(await statusOf(page.request, id)).toBe("OrderCancelled");
  await results.press("Escape");

  await page
    .getByRole("row")
    .filter({ hasText: "E2E typhoon" })
    .getByRole("button", { name: "Delete special hours" })
    .click();
  const removing = page.getByRole("dialog", { name: "Delete special hours" });
  await removing.getByRole("button", { name: "Confirm" }).click();
  await expect(removing).toBeHidden();
  await expect(
    page.getByRole("row").filter({ hasText: "E2E typhoon" }),
  ).toHaveCount(0);
});
