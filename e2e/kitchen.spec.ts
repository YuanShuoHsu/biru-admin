import { type Page, expect } from "@playwright/test";

import type { KitchenStation } from "@/types/orders";

import { storageStateOf } from "./auth";
import { API_URL, STORE_URL, listingOf, localized, test } from "./catalogItems";
import { createCashOrder, moveOrderTo } from "./orders";
import { joinsMenuSocket } from "./pages";

const KITCHEN_PATH = "/en/orders/kitchen";

test.use({ storageState: storageStateOf("MEMBER") });

const newCustomerName = () => `E2E ${crypto.randomUUID().slice(0, 8)}`;

const orderCard = (page: Page, orderNumber: string) =>
  page.locator(".MuiCard-root").filter({
    has: page.getByRole("heading", { exact: true, name: orderNumber }),
  });

// https://playwright.dev/docs/api/class-page#page-unroute-all
test.afterEach(({ page }) => page.unrouteAll({ behavior: "ignoreErrors" }));

test("shows an order from the moment it is paid until it is ready, without a reload", async ({
  page,
  playwright,
}) => {
  const joined = joinsMenuSocket(page);
  await page.goto(KITCHEN_PATH);
  await joined();

  const { id, orderNumber } = await createCashOrder(
    playwright,
    newCustomerName(),
  );
  const card = orderCard(page, orderNumber);
  await expect(card).toHaveCount(0);

  await moveOrderTo(playwright, id, "OrderProcessing");
  await expect(card.getByText(/^Cookie .* 2$/)).toBeVisible();
  await expect(page.getByText("To make")).toBeVisible();

  await moveOrderTo(playwright, id, "OrderPickupAvailable");
  await expect(card).toHaveCount(0);
});

test("shows only the chosen station's orders and remembers the choice", async ({
  catalog,
  page,
  platformAdmin,
  playwright,
}) => {
  test.slow();

  const stationsUrl = `${STORE_URL}/kitchen-stations`;
  const stations: KitchenStation[] = [];
  for (const name of ["bar", "grill"]) {
    const created = await platformAdmin.post(stationsUrl, {
      data: { name: `${catalog.name} ${name}` },
    });
    expect(created.ok(), await created.text()).toBe(true);
    stations.push((await created.json()) as KitchenStation);
  }
  const [bar, grill] = stations;
  const listed = await platformAdmin.post(`${STORE_URL}/menu-items`, {
    data: {
      catalogItemId: catalog.itemId,
      kitchenStationId: bar.id,
      offer: { price: "100" },
    },
  });
  expect(listed.ok(), await listed.text()).toBe(true);
  const { id, orderNumber } = await createCashOrder(
    playwright,
    newCustomerName(),
    { itemNames: [catalog.name] },
  );
  await moveOrderTo(playwright, id, "OrderProcessing");

  await page.goto(KITCHEN_PATH);
  const card = orderCard(page, orderNumber);
  await expect(card).toBeVisible();
  const station = page.getByRole("combobox", { name: "Station" });
  const choose = async (name: string) => {
    const option = page.getByRole("option", { exact: true, name });
    await expect(async () => {
      if (!(await option.isVisible())) await station.click({ timeout: 1_000 });
      await expect(option).toBeVisible({ timeout: 1_000 });
    }).toPass();
    await option.click();
    await expect(station).toHaveText(name);
  };

  await choose(grill.name);
  await expect(card).toHaveCount(0);
  await choose(bar.name);
  await expect(card).toBeVisible();

  await page.goto(KITCHEN_PATH);
  await expect(station).toHaveText(bar.name);

  await test.step("waits for the other stations before the order is ready", async () => {
    const grillName = `${catalog.name} toast`;
    const created = await platformAdmin.post(
      `${API_URL}/api/catalog/sections/${catalog.sectionId}/items`,
      { data: { name: localized(grillName), suggestedPrice: "100" } },
    );
    expect(created.ok(), await created.text()).toBe(true);
    const { id: catalogItemId } = (await created.json()) as { id: string };
    const listed = await platformAdmin.post(`${STORE_URL}/menu-items`, {
      data: {
        catalogItemId,
        kitchenStationId: grill.id,
        offer: { price: "100" },
      },
    });
    expect(listed.ok(), await listed.text()).toBe(true);

    const shared = await createCashOrder(playwright, newCustomerName(), {
      itemNames: [catalog.name, grillName],
    });
    await moveOrderTo(playwright, shared.id, "OrderProcessing");

    const sharedCard = orderCard(page, shared.orderNumber);
    const finish = sharedCard.getByRole("button", { name: "Ready" });
    const waiting = page.getByText(
      `Order ${shared.orderNumber} is done here and waiting for the other stations`,
    );
    await finish.click();
    await expect(waiting).toBeVisible();
    await expect(sharedCard).toHaveCount(0);
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(sharedCard).toBeVisible();
    await finish.click();
    await expect(sharedCard).toHaveCount(0);

    await choose(grill.name);
    await finish.click();
    await expect(
      page.getByText(`Order ${shared.orderNumber} is ready for pickup`),
    ).toBeVisible();
    await expect(sharedCard).toHaveCount(0);

    const listing = await listingOf(platformAdmin, grillName);
    await platformAdmin.patch(
      `${API_URL}/api/offers/${listing?.offer?.id}/availability`,
      { data: { availability: "Discontinued" } },
    );
    const deleted = await platformAdmin.delete(
      `${API_URL}/api/catalog/items/${catalogItemId}`,
    );
    expect(deleted.ok(), await deleted.text()).toBe(true);
  });

  await moveOrderTo(playwright, id, "OrderPickupAvailable");
  for (const { id } of stations) {
    const deleted = await platformAdmin.delete(`${stationsUrl}/${id}`);
    expect(deleted.ok(), await deleted.text()).toBe(true);
  }
});

test("tells how many items and orders are out of sight until they are scrolled to", async ({
  page,
}) => {
  const itemIds = Array.from({ length: 12 }, (_, index) => `item-${index}`);
  await page.route(`${STORE_URL}/orders/kitchen*`, async (route) => {
    const response = await route.fetch();
    const now = new Date().toISOString();
    await route.fulfill({
      json: Array.from({ length: 12 }, (_, index) => ({
        customer: { name: "E2E" },
        id: `order-${index}`,
        items: (index ? itemIds.slice(0, 1) : itemIds).map((id) => ({
          addOns: [],
          id: `${index}-${id}`,
          isPrepared: false,
          menuItemId: id,
          menuItemName: `Item ${id}`,
          modifiers: [],
          orderQuantity: 1,
          otherStationMenuItemIds: [],
          participantNickname: null,
          refundedQuantity: 0,
        })),
        mode: "counter",
        orderDate: now,
        orderNumber: `9${String(index).padStart(2, "0")}`,
        paymentDate: now,
        pickupTime: null,
        tableNumber: null,
      })),
      response,
    });
  });
  const joined = joinsMenuSocket(page);
  await page.goto(KITCHEN_PATH);
  await joined();
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));

  const moreItems = page.getByText(/^\d+ more items?, scroll down$/);
  const moreOrders = page.getByText(/^\d+ more orders? below$/);
  await expect(moreItems).toHaveCount(1);
  await expect(moreOrders).toBeVisible();

  await orderCard(page, "900")
    .getByRole("listitem")
    .last()
    .scrollIntoViewIfNeeded();
  await expect(moreItems).toHaveCount(0);

  await orderCard(page, "911").scrollIntoViewIfNeeded();
  await expect(moreOrders).toHaveCount(0);
});
