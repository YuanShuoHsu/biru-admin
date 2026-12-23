import { type Page, expect } from "@playwright/test";

import { storageStateOf } from "./auth";
import { API_URL, getJson } from "./catalogItems";
import {
  confirmDialog,
  fillLocalizedText,
  openDialog,
  openFromRow,
} from "./dialogs";
import { createIngredient, createRecipe } from "./ingredients";
import { test } from "./stores";

const rowWith = (page: Page, text: string) =>
  page.getByRole("row").filter({ hasText: text });

test("writes a recipe with its ingredients and steps, then deletes it", async ({
  page,
  store: { slug },
  storeAdmin,
}) => {
  test.slow();

  await createIngredient(storeAdmin, slug, "Milk");
  await createIngredient(storeAdmin, slug, "Sugar");
  const recipesPath = `/en/inventory/recipes?organization=${slug}`;
  await page.goto(recipesPath);

  const created = await openDialog(page, "Add recipe");
  await fillLocalizedText(created, "Recipe name", "Syrup");
  await created.getByRole("textbox", { name: "Yield quantity" }).fill("1000");
  await created.getByRole("combobox", { name: "Yield unit" }).click();
  await page.getByRole("option", { exact: true, name: "g" }).click();
  await confirmDialog(page, "Add recipe");
  await expect(page.getByText("Recipe added")).toBeVisible();

  await rowWith(page, "Syrup").getByLabel("View recipe ingredients").click();
  await page.waitForURL(/\/inventory\/recipes\/[^?]+/);
  const recipeId = new URL(page.url()).pathname.split("/").pop();
  const materials = async () =>
    (
      await getJson<{
        data: { ingredientName: { en: string }; requiredQuantity: string }[];
      }>(storeAdmin, `${API_URL}/api/recipes/${recipeId}/recipe-ingredients`)
    ).data.map(({ ingredientName, requiredQuantity }) => [
      ingredientName.en,
      Number(requiredQuantity),
    ]);

  for (const [name, amount] of [
    ["Milk", "200"],
    ["Sugar", "50"],
  ]) {
    const added = await openDialog(page, "Create recipe ingredient");
    await added.getByRole("combobox", { name: "Ingredient" }).fill(name);
    await page.getByRole("option", { exact: true, name }).click();
    await added.getByRole("textbox", { name: "Amount" }).fill(amount);
    await confirmDialog(page, "Create recipe ingredient");
    await expect(rowWith(page, name)).toBeVisible();
  }

  const edited = await openFromRow(
    page,
    rowWith(page, "Milk"),
    "Edit recipe ingredient",
  );
  await edited.getByRole("textbox", { name: "Amount" }).fill("250");
  await confirmDialog(page, "Edit recipe ingredient");
  await openFromRow(page, rowWith(page, "Sugar"), "Delete recipe ingredient");
  await confirmDialog(page, "Delete recipe ingredient");
  await expect(rowWith(page, "Sugar")).toHaveCount(0);
  expect(await materials()).toEqual([["Milk", 250]]);

  const steps = await openDialog(page, "Edit instructions");
  await steps.getByRole("button", { name: "Add step" }).click();
  await fillLocalizedText(steps, "Instructions", "Pour");
  await confirmDialog(page, "Edit instructions");
  await expect(page.getByRole("listitem").getByText("Pour")).toBeVisible();

  await page.goto(recipesPath);
  await openFromRow(page, rowWith(page, "Syrup"), "Delete recipe");
  await confirmDialog(page, "Delete recipe");
  await expect(page.getByText("Recipe deleted")).toBeVisible();
  await expect(rowWith(page, "Syrup")).toHaveCount(0);
});

test.describe("as a member", () => {
  test.use({ storageState: storageStateOf("MEMBER") });

  test("sees the stock but not the purchase prices or suppliers", async ({
    page,
  }) => {
    await page.goto("/en/inventory/ingredients?organization=e2e-store");
    await expect(
      page.getByRole("button", { name: "Record product waste" }),
    ).toBeVisible();
    await expect(
      page.getByRole("columnheader", { name: "Ingredient name" }),
    ).toBeVisible();
    await expect(
      page.getByRole("columnheader", { exact: true, name: "Price" }),
    ).toHaveCount(0);
    for (const name of ["Create ingredient", "Batch Delete Ingredients"])
      await expect(page.getByRole("button", { name })).toHaveCount(0);
    for (const name of ["Suppliers", "Purchase orders"])
      await expect(page.getByRole("tab", { name })).toHaveCount(0);
  });
});

test("sets the packaging deducted with each takeaway cup", async ({
  page,
  store: { slug },
  storeAdmin,
}) => {
  const cup = await createIngredient(storeAdmin, slug, "Cup");
  const plain = await createRecipe(storeAdmin, slug, "Plain cup", {
    [cup.id]: "10",
  });
  const sleeve = await createRecipe(storeAdmin, slug, "Cup with sleeve", {
    [cup.id]: "50",
  });
  const packagingUrl = `${API_URL}/api/organizations/${slug}/takeaway-packaging`;
  const hotLid = {
    cupSeal: "lid",
    cupSize: "12oz",
    servingTemperature: "Hot",
  };
  // 只列客人點得到的組合和設定過的組合，先設一種才一定會列出來
  const preset = await storeAdmin.put(packagingUrl, {
    data: { items: [{ ...hotLid, recipeId: plain.id }] },
  });
  expect(preset.ok(), await preset.text()).toBe(true);

  await page.goto(`/en/inventory/takeaway-packaging?organization=${slug}`);
  const row = rowWith(page, "Hot · 12 oz · Lid");
  await expect(row).toContainText("Plain cup");
  await expect(row).toContainText("$1");

  const dialog = await openDialog(page, "Edit takeaway packaging");
  await dialog
    .getByRole("combobox", { name: "Hot · 12 oz · Lid" })
    .fill("Cup with sleeve");
  await page.getByRole("option", { name: "Cup with sleeve" }).click();
  await confirmDialog(page, "Edit takeaway packaging");
  await expect(page.getByText("Takeaway packaging updated")).toBeVisible();
  await expect(row).toContainText("Cup with sleeve");
  await expect(row).toContainText("$5");
  expect(await getJson(storeAdmin, packagingUrl)).toContainEqual(
    expect.objectContaining({ ...hotLid, recipeId: sleeve.id }),
  );
});
