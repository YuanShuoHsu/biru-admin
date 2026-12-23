import { type Page, expect } from "@playwright/test";

import { API_URL, getJson } from "./catalogItems";
import { confirmDialog, openDialog } from "./dialogs";
import { createIngredient, ingredientNamed } from "./ingredients";
import { test } from "./stores";

const openTab = (page: Page, tab: string, slug: string) =>
  page.goto(`/en/inventory/${tab}?organization=${slug}`);

test("orders from a supplier and receives it in two deliveries", async ({
  page,
  store: { slug },
  storeAdmin,
}) => {
  test.slow();

  await createIngredient(storeAdmin, slug, "Milk", { inventoryLevel: "0" });
  const stock = async () =>
    Number((await ingredientNamed(storeAdmin, slug, "Milk"))?.inventoryLevel);

  await openTab(page, "suppliers", slug);
  const supplier = await openDialog(page, "Create supplier");
  await supplier.getByRole("textbox", { name: "Supplier name" }).fill("Dairy");
  await supplier.getByRole("combobox", { name: "Ingredients" }).fill("Milk");
  await page.getByRole("option", { name: "Milk" }).click();
  await page.keyboard.press("Escape");
  await confirmDialog(page, "Create supplier");
  await expect(page.getByText("Supplier created")).toBeVisible();

  await openTab(page, "purchase-orders", slug);
  const order = await openDialog(page, "New purchase order");
  await order.getByRole("combobox", { name: "Supplier" }).fill("Dairy");
  await page.getByRole("option", { name: "Dairy" }).click();
  await order.getByRole("combobox", { name: "Ingredient name" }).click();
  await page.getByRole("option", { name: /^Milk/ }).click();
  await order.getByRole("textbox", { name: "Packages ordered" }).fill("3");
  await confirmDialog(page, "New purchase order");
  await expect(page.getByText("Draft purchase order created")).toBeVisible();

  const row = page.getByRole("row").filter({ hasText: "Dairy" });
  await expect(row).toContainText("Draft");
  await row.getByLabel("View details").click();
  await page.waitForURL(/\/purchase-orders\/[^?]+/);
  const statusIs = (status: string) =>
    expect(page.getByText(status, { exact: true }).first()).toBeVisible();

  await openDialog(page, "Send purchase order");
  await confirmDialog(page, "Send purchase order");
  await statusIs("Ordered");

  const receive = async (expected: string, amount: string) => {
    const dialog = await openDialog(page, "Receive delivery");
    const received = dialog.getByRole("textbox", { name: "Quantity received" });
    await expect(received).toHaveValue(expected);
    await received.fill(amount);
    await confirmDialog(page, "Receive delivery");
    await expect(page.getByText("Delivery received").first()).toBeVisible();
  };
  await receive("3", "1");
  await statusIs("Partially received");
  await expect.poll(stock).toBe(1000);
  await receive("2", "2");
  await statusIs("Received");
  await expect.poll(stock).toBe(3000);
  await expect(
    page.getByRole("button", { name: "Receive delivery" }),
  ).toHaveCount(0);

  const { total } = await getJson<{ total: number }>(
    storeAdmin,
    `${API_URL}/api/organizations/${slug}/inventory/receipts`,
  );
  expect(total).toBe(2);
});

test("receives a delivery without an order and updates the price", async ({
  page,
  store: { slug },
  storeAdmin,
}) => {
  await createIngredient(storeAdmin, slug, "Flour", { inventoryLevel: "500" });
  await openTab(page, "receipts", slug);

  const dialog = await openDialog(page, "Receive delivery");
  await dialog.getByRole("combobox", { name: "Ingredient" }).fill("Flour");
  await page.getByRole("option", { name: "Flour" }).click();
  await dialog.getByRole("textbox", { name: "Quantity received" }).fill("2");
  await dialog
    .getByRole("textbox", { name: "Delivered package price" })
    .fill("130");
  await confirmDialog(page, "Receive delivery");
  await expect(page.getByText("Delivery received")).toBeVisible();

  expect(await ingredientNamed(storeAdmin, slug, "Flour")).toMatchObject({
    inventoryLevel: "2500.000",
    price: "130.00",
  });
  await expect(page.getByRole("row")).toHaveCount(2);
});
