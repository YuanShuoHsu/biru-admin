import { type Page, expect, mergeTests } from "@playwright/test";

import { API_URL, test as catalogTest, getJson } from "./catalogItems";
import { confirmDialog, openDialog, openFromRow, rowOf } from "./dialogs";
import { createIngredient, createRecipe, ingredientNamed } from "./ingredients";
import { joinsMenuSocket } from "./pages";
import { json } from "./staff";
import { test as storeTest } from "./stores";

// 在自己的門市用 105 元販售測試品項；品項要先停售、選項的食譜要先刪，目錄才能刪
const test = mergeTests(catalogTest, storeTest).extend<{ menuItemId: string }>({
  menuItemId: async (
    { catalog: { itemId, modifierId }, store, storeAdmin },
    provide,
  ) => {
    const { id, offer } = await json<{ id: string; offer: { id: string } }>(
      await storeAdmin.post(
        `${API_URL}/api/organizations/${store.slug}/menu-items`,
        { data: { catalogItemId: itemId, offer: { price: "105" } } },
      ),
    );

    await provide(id);

    const { recipe } = await getJson<{ recipe: { id: string } | null }>(
      storeAdmin,
      `${API_URL}/api/organizations/${store.slug}/catalog-modifiers/${modifierId}/recipe`,
    );
    if (recipe) {
      const deleted = await storeAdmin.delete(
        `${API_URL}/api/recipes/${recipe.id}`,
      );
      expect(deleted.ok(), await deleted.text()).toBe(true);
    }
    await json(
      await storeAdmin.patch(`${API_URL}/api/offers/${offer.id}/availability`, {
        data: { availability: "Discontinued" },
      }),
    );
  },
});

const addMaterial = async (page: Page, name: string, amount: string) => {
  const dialog = await openDialog(page, "Create recipe ingredient");
  await dialog.getByRole("combobox", { name: "Ingredient" }).fill(name);
  await page.getByRole("option", { exact: true, name }).click();
  await dialog.getByRole("textbox", { name: "Amount" }).fill(amount);
  await confirmDialog(page, "Create recipe ingredient");
};

test("adds a recipe to a menu item and shows its margin and labels", async ({
  catalog: { itemId, name },
  menuItemId,
  page,
  platformAdmin,
  store: { slug },
  storeAdmin,
}) => {
  test.slow();

  await json(
    await platformAdmin.patch(`${API_URL}/api/catalog/items/${itemId}`, {
      data: { suitableForDiet: ["VeganDiet"] },
    }),
  );
  await createIngredient(storeAdmin, slug, "Milk", {
    allergens: ["Milk"],
    containsMilk: true,
    labelsConfirmed: true,
  });

  const listingsPath = `/en/menus/listings?organization=${slug}&quickFilterValue=${encodeURIComponent(name)}`;
  await page.goto(listingsPath);
  await expect(rowOf(page, name)).toContainText("No recipe, can't derive");
  await rowOf(page, name)
    .getByRole("link", { name: "Recipe", exact: true })
    .click();
  await page.waitForURL(`**/menus/listings/${menuItemId}/ingredients*`);

  await addMaterial(page, "Milk", "100");
  const recipe = page.getByRole("row").filter({ hasText: "TWD" });
  await expect(recipe).toContainText("TWD 10");
  await expect(recipe).toContainText("TWD 95");
  await expect(recipe).toContainText("90.5%");
  await expect(
    page.getByRole("button", { name: "Create recipe ingredient" }),
  ).toHaveCount(0);

  const servings = await openFromRow(page, recipe, "Edit servings");
  await servings.getByRole("textbox", { name: "Servings" }).fill("2");
  await confirmDialog(page, "Edit servings");
  await expect(recipe).toContainText("TWD 100");
  await expect(recipe).toContainText("95.2%");

  await page.goto(listingsPath);
  await expect(rowOf(page, name)).toContainText(
    "Allergens: Milk (cow or goat)",
  );
  await expect(rowOf(page, name)).toContainText(
    'Marked "Vegan" but the recipe doesn\'t match',
  );
});

test("adds a recipe to a modifier", async ({
  catalog: { modifierId, name },
  menuItemId,
  page,
  store: { slug },
  storeAdmin,
}) => {
  expect(menuItemId).toBeTruthy();
  const milk = await createIngredient(storeAdmin, slug, "Milk");

  await page.goto(`/en/menus/modifiers?organization=${slug}`);
  await rowOf(page, name)
    .getByRole("link", { name: "Recipe", exact: true })
    .click();
  await page.waitForURL(`**/menus/modifiers/${modifierId}/ingredients*`);

  await addMaterial(page, "Milk", "30");
  await expect(page.getByRole("row").filter({ hasText: "TWD" })).toContainText(
    "TWD 3",
  );
  expect(
    await getJson(
      storeAdmin,
      `${API_URL}/api/organizations/${slug}/catalog-modifiers/${modifierId}/recipe`,
    ),
  ).toMatchObject({
    recipe: {
      modifierId,
      recipeIngredients: [
        { ingredientId: milk.id, requiredQuantity: "30.000" },
      ],
    },
  });
});

test("deducts a wasted item's ingredients and warns about low stock", async ({
  catalog: { name },
  menuItemId,
  page,
  store: { slug },
  storeAdmin,
}) => {
  const flour = await createIngredient(storeAdmin, slug, "Flour", {
    labelsConfirmed: true,
    lowStockThreshold: "4900",
  });
  await createRecipe(
    storeAdmin,
    slug,
    name,
    { [flour.id]: "100" },
    { menuItemId },
  );

  const joined = joinsMenuSocket(page);
  await page.goto(`/en/inventory/ingredients?organization=${slug}`);
  await expect(rowOf(page, "Flour")).toBeVisible();
  await joined();
  const dialog = await openDialog(page, "Record product waste");
  await dialog.getByRole("combobox", { name: "Item" }).fill(name);
  await page.getByRole("option", { name }).click();
  await dialog.getByRole("textbox", { name: "Servings wasted" }).fill("2");
  await dialog.getByRole("combobox", { name: "Waste reason" }).click();
  await page.getByRole("option", { name: "Made wrong" }).click();
  await confirmDialog(page, "Record product waste");

  await expect(page.getByText(`Recorded waste of ${name}`)).toBeVisible();
  await expect(
    page.getByText("Flour dropped to or below the low stock threshold"),
  ).toBeVisible();
  expect(
    Number((await ingredientNamed(storeAdmin, slug, "Flour"))?.inventoryLevel),
  ).toBe(4800);
});
