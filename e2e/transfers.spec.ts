import { type APIRequestContext, type Page, expect } from "@playwright/test";

import type { InventoryTransfer } from "@/types/inventory";

import { API_URL } from "./catalogItems";
import { confirmDialog, openDialog } from "./dialogs";
import { createIngredient, ingredientNamed, receive } from "./ingredients";
import { test } from "./stores";

const rowWith = (page: Page, text: string) =>
  page.getByRole("row").filter({ hasText: text });

const stockOf = async (
  request: APIRequestContext,
  slug: string,
  name: string,
) => Number((await ingredientNamed(request, slug, name))?.inventoryLevel);

test("sends ingredients to another store, which receives them short", async ({
  otherStore,
  page,
  store,
  storeAdmin,
}) => {
  test.slow();

  const milk = await createIngredient(storeAdmin, store.slug, "Milk", {
    inventoryLevel: "0",
  });
  const otherMilk = await createIngredient(
    storeAdmin,
    otherStore.slug,
    "Milk",
    { inventoryLevel: "0" },
  );
  await receive(storeAdmin, store.slug, milk.id, "3", "2099-01-31");

  await page.goto(`/en/inventory/transfers?organization=${store.slug}`);
  const sent = await openDialog(page, "Send ingredients");
  await sent.getByRole("button", { name: "Confirm" }).click();
  await expect(sent.getByText("Choose the receiving store.")).toBeVisible();
  await sent
    .getByRole("combobox", { name: "Receiving store" })
    .fill(otherStore.name);
  await page.getByRole("option", { name: otherStore.name }).click();
  await sent.getByRole("combobox", { name: "Ingredient" }).fill("Milk");
  await page.getByRole("option", { name: "Milk" }).click();
  await expect(sent.getByText("3,000 g in stock")).toBeVisible();
  await sent.getByRole("combobox", { name: "Lot" }).click();
  await page.getByRole("option", { name: /3,000 g left/ }).click();
  await sent.getByRole("textbox", { name: "Quantity sent" }).fill("2");
  await confirmDialog(page, "Send ingredients");
  await expect(rowWith(page, otherStore.name)).toContainText(
    "Awaiting receipt",
  );
  expect(await stockOf(storeAdmin, store.slug, "Milk")).toBe(1000);

  await page.goto(`/en/inventory/transfers?organization=${otherStore.slug}`);
  await expect(page.getByRole("tab", { name: "Transfers 1" })).toBeVisible();
  await rowWith(page, store.name).getByLabel("View details").click();
  await page.waitForURL(/\/transfers\/[^/?]+/);
  const received = await openDialog(page, "Receive transfer");
  await expect(
    received.getByRole("combobox", { name: "Add to ingredient" }),
  ).toHaveValue("Milk");
  await received
    .getByRole("textbox", { name: "Quantity received" })
    .fill("1500");
  await received.getByRole("button", { name: "Confirm" }).click();
  await expect(
    received.getByText("Less arrived than was sent. Choose a reason."),
  ).toBeVisible();
  await received.getByRole("combobox", { name: "Shortage reason" }).click();
  await page.getByRole("option", { name: "Damaged on the way" }).click();
  await confirmDialog(page, "Receive transfer");
  await expect(page.getByText("Transfer received")).toBeVisible();
  await expect(rowWith(page, "Milk")).toContainText("Damaged on the way");
  expect(await stockOf(storeAdmin, store.slug, "Milk")).toBe(1000);
  expect(await stockOf(storeAdmin, otherStore.slug, "Milk")).toBe(1500);

  await page.goto(
    `/en/inventory/ingredients/${otherMilk.id}/lots?organization=${otherStore.slug}`,
  );
  await expect(
    rowWith(page, `Transfer from ${store.name}`).first(),
  ).toContainText("01/31/2099");
});

test("cancels a transfer before it is received", async ({
  otherStore,
  page,
  store,
  storeAdmin,
}) => {
  const beans = await createIngredient(storeAdmin, store.slug, "Beans", {
    inventoryLevel: "1000",
  });
  const created = await storeAdmin.post(
    `${API_URL}/api/organizations/${store.slug}/inventory/transfers`,
    {
      data: {
        items: [{ ingredientId: beans.id, quantity: "400" }],
        toOrganizationId: otherStore.id,
      },
    },
  );
  expect(created.ok(), await created.text()).toBe(true);
  const { id } = (await created.json()) as InventoryTransfer;
  expect(await stockOf(storeAdmin, store.slug, "Beans")).toBe(600);

  await page.goto(`/en/inventory/transfers/${id}?organization=${store.slug}`);
  await openDialog(page, "Cancel transfer");
  await confirmDialog(page, "Cancel transfer");
  await expect(page.getByText("Transfer cancelled")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Cancel transfer" }),
  ).toHaveCount(0);
  expect(await stockOf(storeAdmin, store.slug, "Beans")).toBe(1000);
});
