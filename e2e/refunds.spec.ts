import {
  type APIRequestContext,
  type Locator,
  type Page,
  expect,
} from "@playwright/test";
import { readFile } from "node:fs/promises";

import { API_URL } from "./catalogItems";
import { openDialog, openFromRow } from "./dialogs";
import { notifyPayment } from "./ecpay";
import { taipeiDate } from "./orders";
import { json } from "./staff";
import {
  type StoreOrder,
  allowOnlinePayment,
  listCookie,
  openAllDay,
  placePickupOrder,
  storeUrlOf,
} from "./storeOrders";
import { type StoreFixture, addDiningTables, test as base } from "./stores";
import { registerTicket } from "./tickets";

type Customer = "Free" | "Paid" | "Unpaid";

// 明天中午取餐的三種訂單。測試環境不能真的退刷信用卡，免費的訂單走同一條退款流程
const test = base.extend<{
  guest: APIRequestContext;
  pickups: Record<Customer, StoreOrder>;
}>({
  guest: async ({ playwright }, provide) => {
    const guest = await playwright.request.newContext({
      storageState: { cookies: [], origins: [] },
    });
    await provide(guest);
    await guest.dispose();
  },
  pickups: async ({ guest, store, storeAdmin }, provide) => {
    await openAllDay(storeAdmin, store);
    await allowOnlinePayment(storeAdmin, store);
    const { menuItemId, offerId } = await listCookie(
      storeAdmin,
      store.slug,
      "50",
    );
    const place = (name: Customer) =>
      placePickupOrder(guest, store.slug, {
        date: taipeiDate(1),
        menuItemId,
        name,
        payment: name === "Free" ? "Credit" : "Jkopay",
      });
    const Paid = await place("Paid");
    expect(await notifyPayment(guest, Paid, { amount: "100" })).toBe("1|OK");
    const Unpaid = await place("Unpaid");
    await json(
      await storeAdmin.patch(`${API_URL}/api/offers/${offerId}`, {
        data: { price: "0" },
      }),
    );
    const pickups = { Free: await place("Free"), Paid, Unpaid };

    await provide(pickups);

    // 還有沒做完的訂單時門市不能停業
    for (const { id } of Object.values(pickups)) {
      await storeAdmin.post(`${storeUrlOf(store.slug)}/orders/${id}/refunds`, {
        data: { buyerConsented: true, reasonCode: "other", reason: "E2E" },
      });
      await storeAdmin.patch(
        `${storeUrlOf(store.slug)}/orders/transitions/OrderCancelled`,
        { data: { orderIds: [id] } },
      );
    }
  },
});

const openOrders = (page: Page, { slug }: StoreFixture) =>
  page.goto(`/en/orders/list?organization=${slug}`);

const rowOf = (page: Page, customer: Customer) =>
  page.getByRole("row").filter({
    has: page.getByRole("gridcell", { exact: true, name: customer }),
  });

const openDetails = (page: Page, row: Locator) =>
  openFromRow(page, row, "View order details");

test("cancels the paid and unpaid orders and the waitlist when the store closes", async ({
  page,
  pickups: { Free, Paid, Unpaid },
  store,
  storeAdmin,
}) => {
  test.slow();

  await addDiningTables(storeAdmin, store.slug, [1]);
  const { ticketNumber } = await registerTicket(storeAdmin, store.slug);
  await json(
    await storeAdmin.post(`${storeUrlOf(store.slug)}/special-hours`, {
      data: {
        note: "E2E typhoon",
        openingHours: null,
        validFrom: taipeiDate(0),
        validThrough: taipeiDate(1),
      },
    }),
  );

  await page.goto(`/en/organizations/${store.slug}/special-hours`);
  const affected = await openDialog(
    page,
    "Cancel and notify",
    "These fall outside opening hours",
  );
  for (const text of [
    "Orders that can be cancelled and refunded automatically (1)",
    "Orders to refund separately (1)",
    "Unpaid orders (1)",
    "Today's waitlist tickets (1)",
  ])
    await expect(affected.getByText(text, { exact: true })).toBeVisible();
  await affected.getByRole("button", { name: "Cancel and notify" }).click();

  const results = page.getByRole("dialog", { name: "Results" });
  for (const text of [
    `${Free.orderNumber}: Refunded`,
    `${Unpaid.orderNumber}: Cancelled`,
    `${ticketNumber}: Cancelled`,
  ])
    await expect(results.getByText(text, { exact: true })).toBeVisible();
  await results.press("Escape");
  await expect(results).toBeHidden();

  // 街口不能線上退款，留在提示裡讓店家自己退
  await page.getByRole("button", { name: "View details" }).click();
  await expect(
    affected.getByText("Orders to refund separately (1)", { exact: true }),
  ).toBeVisible();
  await expect(
    affected.getByText(new RegExp(`^${Paid.orderNumber}\\b.*Paid`)),
  ).toBeVisible();
  await expect(
    affected.getByRole("button", { name: "Cancel and notify" }),
  ).toHaveCount(0);
});

test("shows that the customer cancelled the order online", async ({
  guest,
  page,
  pickups: { Free },
  store,
}) => {
  await json(
    await guest.post(
      `${storeUrlOf(store.slug)}/orders/${Free.id}/cancellation`,
      { params: { accessToken: Free.accessToken } },
    ),
  );

  await openOrders(page, store);
  const details = await openDetails(page, rowOf(page, "Free"));
  for (const text of ["Full refund", "Customer cancelled online"])
    await expect(details.getByText(text).first()).toBeVisible();
  // 客人自己取消的，沒有經手的店員
  await expect(details.getByText("Operator", { exact: true })).toHaveCount(0);
});

test("exports the refunded amount of each order", async ({
  page,
  pickups: { Paid },
  store,
  storeAdmin,
}) => {
  await json(
    await storeAdmin.post(
      `${storeUrlOf(store.slug)}/orders/${Paid.id}/refunds`,
      { data: { buyerConsented: true, reasonCode: "outOfStock" } },
    ),
  );

  await openOrders(page, store);
  await expect(rowOf(page, "Paid")).toBeVisible();
  const csv = page.getByRole("menuitem", { name: "Download as CSV" });
  await expect(async () => {
    if (!(await csv.isVisible()))
      await page
        .getByRole("button", { exact: true, name: "Export" })
        .click({ timeout: 1_000 });
    await expect(csv).toBeVisible({ timeout: 1_000 });
  }).toPass();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    csv.click(),
  ]);
  const [header, ...lines] = (await readFile(await download.path(), "utf8"))
    .trim()
    .split(/\r?\n/)
    .map((line) => line.split(","));
  const refundedAmount = header.indexOf("Refunded");
  const refundedOf = (customer: Customer) =>
    lines.find((line) => line.includes(customer))?.[refundedAmount];

  expect(refundedAmount).toBeGreaterThan(-1);
  expect(refundedOf("Paid")).toBe("100.00");
  expect(refundedOf("Unpaid")).toBe("0.00");
});
