import { type Page, expect } from "@playwright/test";

import type { KitchenStation } from "@/types/orders";

import { storageStateOf } from "./auth";
import { STORE_URL, test } from "./catalogItems";
import { createCashOrder, moveOrderTo } from "./orders";
import { joinsMenuSocket } from "./pages";

const KITCHEN_PATH = "/en/orders/kitchen";

test.use({ storageState: storageStateOf("MEMBER") });

const newCustomerName = () => `E2E ${crypto.randomUUID().slice(0, 8)}`;

const orderCard = (page: Page, orderNumber: string) =>
  page
    .locator(".MuiCard-root")
    .filter({
      has: page.getByRole("heading", { exact: true, name: orderNumber }),
    });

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
    { itemName: catalog.name },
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

  await moveOrderTo(playwright, id, "OrderPickupAvailable");
  for (const { id } of stations) {
    const deleted = await platformAdmin.delete(`${stationsUrl}/${id}`);
    expect(deleted.ok(), await deleted.text()).toBe(true);
  }
});
