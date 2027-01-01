import {
  type APIRequestContext,
  type Locator,
  type Page,
  expect,
} from "@playwright/test";

import { API_URL, getJson } from "./catalogItems";
import {
  LANGUAGE_TABS,
  chooseMoreAction,
  confirmDialog,
  fillLocalizedText,
  openDialog,
  openFromRow,
} from "./dialogs";
import {
  createIngredient,
  createRecipe,
  ingredientNamed,
  receive,
} from "./ingredients";
import { test } from "./stores";

const openIngredients = (page: Page, slug: string) =>
  page.goto(`/en/inventory/ingredients?organization=${slug}`);

const rowWith = (page: Page, text: string) =>
  page.getByRole("row").filter({ hasText: text });

const choose = async (
  page: Page,
  dialog: Locator,
  label: string,
  option: string,
) => {
  await dialog.getByRole("combobox", { exact: true, name: label }).click();
  await page.getByRole("option", { exact: true, name: option }).click();
};

const expectStock = (
  request: APIRequestContext,
  slug: string,
  levels: Record<string, number>,
) =>
  expect
    .poll(async () =>
      Object.fromEntries(
        await Promise.all(
          Object.keys(levels).map(async (name) => [
            name,
            Number(
              (await ingredientNamed(request, slug, name))?.inventoryLevel,
            ),
          ]),
        ),
      ),
    )
    .toEqual(levels);

const openPriceHistory = async (page: Page, name: string) => {
  await rowWith(page, name).getByLabel("View price history").click();
  await page.waitForURL(/\/price-history/);

  return openFromRow(
    page,
    page.getByRole("row").nth(1),
    "Estimate impact",
    /^Impact of the/,
  );
};

test("creates an ingredient, reprices it and counts it in packages", async ({
  page,
  store: { slug },
  storeAdmin,
}) => {
  await createIngredient(storeAdmin, slug, "Sugar");
  await openIngredients(page, slug);

  const created = await openDialog(page, "Create ingredient");
  await fillLocalizedText(created, "Ingredient name", "Milk");
  await created
    .getByRole("textbox", { exact: true, name: "Price" })
    .fill("120");
  await created
    .getByRole("textbox", { exact: true, name: "Content" })
    .fill("1");
  await choose(page, created, "Content unit", "kg");
  await created.getByRole("textbox", { name: "Stock (optional)" }).fill("2");
  await expect(created.getByText("2,000 g")).toBeVisible();
  await confirmDialog(page, "Create ingredient");
  await expect(page.getByText("Ingredient Milk created")).toBeVisible();
  expect(await ingredientNamed(storeAdmin, slug, "Milk")).toMatchObject({
    inventoryLevel: "2000.000",
    price: "120.00",
    unitCode: "GRM",
  });

  const edited = await openFromRow(
    page,
    rowWith(page, "Milk"),
    "Edit ingredient",
  );
  await edited.getByRole("textbox", { exact: true, name: "Price" }).fill("150");
  await edited.getByRole("textbox", { name: "Stock (optional)" }).fill("1.5");
  await edited
    .getByRole("textbox", { name: "Stock change notes" })
    .fill("Half a pack left");
  await edited.getByRole("textbox", { name: "Low stock threshold" }).fill("2");
  await confirmDialog(page, "Edit ingredient");
  await expect(page.getByText("Ingredient Milk updated")).toBeVisible();
  expect(await ingredientNamed(storeAdmin, slug, "Milk")).toMatchObject({
    inventoryLevel: "1500.000",
    lowStockThreshold: "2000.000",
    price: "150.00",
  });

  await page.getByRole("button", { exact: true, name: "Low stock" }).click();
  await expect(rowWith(page, "Sugar")).toHaveCount(0);
  await expect(rowWith(page, "Milk")).toBeVisible();

  const history = await openPriceHistory(page, "Milk");
  await expect(history.getByText(/^Impact of the .+ price$/)).toBeVisible();
  await expect(history.getByText(/^Change: \+25(\.0+)?%$/)).toBeVisible();
});

test("asks for a new count when the unit changes", async ({
  page,
  store: { slug },
  storeAdmin,
}) => {
  await createIngredient(storeAdmin, slug, "Eggs");
  await openIngredients(page, slug);

  const dialog = await openFromRow(
    page,
    rowWith(page, "Eggs"),
    "Edit ingredient",
  );
  await choose(page, dialog, "Content unit", "pcs");
  await expect(
    dialog.getByText(/^After changing the unit, enter the stock/),
  ).toBeVisible();
  await dialog
    .getByRole("textbox", { exact: true, name: "Content" })
    .fill("10");
  await dialog.getByRole("button", { name: "Confirm" }).click();
  await expect(
    dialog.getByText("Stock is required when changing the unit."),
  ).toBeVisible();
  await dialog.getByRole("textbox", { exact: true, name: "Stock" }).fill("3");
  await confirmDialog(page, "Edit ingredient");

  await expect
    .poll(() => ingredientNamed(storeAdmin, slug, "Eggs"))
    .toMatchObject({ inventoryLevel: "30.000", unitCode: "H87" });
});

test("shows about how many pieces a recipe amount is", async ({
  page,
  store: { slug },
  storeAdmin,
}) => {
  test.slow();

  const { id } = await createIngredient(storeAdmin, slug, "Whole egg");
  const recipe = await createRecipe(storeAdmin, slug, "Basque cheesecake", {
    [id]: "160",
  });
  await openIngredients(page, slug);

  const dialog = await openFromRow(
    page,
    rowWith(page, "Whole egg"),
    "Edit ingredient",
  );
  const weight = dialog.getByRole("textbox", {
    name: "Approximate weight per piece",
  });
  await weight.fill("55");
  await dialog.getByRole("button", { name: "Confirm" }).click();
  await expect(
    dialog.getByText("Please fill in the localized text."),
  ).toBeVisible();
  for (const tab of LANGUAGE_TABS) {
    await dialog.getByRole("tab", { name: tab }).last().click();
    await dialog.getByRole("textbox", { name: "Piece unit" }).fill("eggs");
  }
  await confirmDialog(page, "Edit ingredient");
  await expect
    .poll(() => ingredientNamed(storeAdmin, slug, "Whole egg"))
    .toMatchObject({ pieceUnitText: { en: "eggs" }, pieceWeight: "55.000" });

  await page.goto(`/en/inventory/recipes/${recipe.id}?organization=${slug}`);
  await expect(
    rowWith(page, "Whole egg").getByText("160 g(approx. 3 eggs)"),
  ).toBeVisible();

  await openIngredients(page, slug);
  await openFromRow(page, rowWith(page, "Whole egg"), "Edit ingredient");
  await weight.fill("");
  await confirmDialog(page, "Edit ingredient");
  await expect
    .poll(() => ingredientNamed(storeAdmin, slug, "Whole egg"))
    .toMatchObject({ pieceUnitText: null, pieceWeight: null });
});

test("makes a batch of a house-made ingredient and records waste", async ({
  page,
  store: { slug },
  storeAdmin,
}) => {
  const milk = await createIngredient(storeAdmin, slug, "Milk");
  const recipe = await createRecipe(
    storeAdmin,
    slug,
    "Foam recipe",
    { [milk.id]: "500" },
    { recipeYieldQuantity: "1000", recipeYieldUnitCode: "GRM" },
  );
  await createIngredient(storeAdmin, slug, "Foam", {
    eligibleQuantity: undefined,
    eligibleQuantityUnitCode: undefined,
    inventoryLevel: "0",
    price: undefined,
    recipeId: recipe.id,
  });
  await openIngredients(page, slug);
  await expect(rowWith(page, "Foam").getByText("House-made")).toBeVisible();

  const batch = await openFromRow(page, rowWith(page, "Foam"), "Make a batch");
  await batch.getByRole("textbox", { name: "Actual yield" }).fill("2000");
  await confirmDialog(page, "Make a batch");
  await expect(page.getByText("Made a batch of Foam")).toBeVisible();
  await expectStock(storeAdmin, slug, { Foam: 2000, Milk: 4000 });

  const waste = await openFromRow(page, rowWith(page, "Foam"), "Record waste");
  await waste.getByRole("textbox", { name: "Amount wasted" }).fill("300");
  await choose(page, waste, "Waste reason", "Spilled");
  await confirmDialog(page, "Record waste");
  await expect(page.getByText("Recorded waste of Foam")).toBeVisible();
  await expectStock(storeAdmin, slug, { Foam: 1700, Milk: 4000 });

  await rowWith(page, "Foam").getByLabel("View stock movements").click();
  await page.waitForURL(/\/transactions/);
  for (const reason of ["Batch made", "Waste"])
    await expect(
      page.getByRole("gridcell", { exact: true, name: reason }),
    ).toBeVisible();
});

test("takes stock once when the response is lost and the form is sent again", async ({
  page,
  store: { slug },
  storeAdmin,
}) => {
  const milk = await createIngredient(storeAdmin, slug, "Milk");
  const recipe = await createRecipe(
    storeAdmin,
    slug,
    "Foam recipe",
    { [milk.id]: "500" },
    { recipeYieldQuantity: "1000", recipeYieldUnitCode: "GRM" },
  );
  await createIngredient(storeAdmin, slug, "Foam", {
    eligibleQuantity: undefined,
    eligibleQuantityUnitCode: undefined,
    inventoryLevel: "0",
    price: undefined,
    recipeId: recipe.id,
  });
  const statuses: number[] = [];
  const loseResponse = (path: string) =>
    page.route(
      `**/api/${path}`,
      async (route) => {
        statuses.push((await route.fetch()).status());

        return route.abort();
      },
      { times: 1 },
    );
  const submitTwice = async (dialog: Locator, title: string) => {
    const confirm = dialog.getByRole("button", { name: "Confirm" });
    const sent = statuses.length;
    await confirm.click();
    await expect.poll(() => statuses.length).toBe(sent + 1);
    await expect(confirm).toBeEnabled();
    await confirmDialog(page, title);
  };
  await openIngredients(page, slug);

  await loseResponse("organizations/*/ingredients/*/batches");
  const batch = await openFromRow(page, rowWith(page, "Foam"), "Make a batch");
  await batch.getByRole("textbox", { name: "Actual yield" }).fill("2000");
  await submitTwice(batch, "Make a batch");
  await expectStock(storeAdmin, slug, { Foam: 2000, Milk: 4000 });

  await loseResponse("ingredients/*/waste");
  const waste = await openFromRow(page, rowWith(page, "Foam"), "Record waste");
  await waste.getByRole("textbox", { name: "Amount wasted" }).fill("300");
  await choose(page, waste, "Waste reason", "Spilled");
  await submitTwice(waste, "Record waste");
  await expect(page.getByText("Recorded waste of Foam")).toBeVisible();
  await expectStock(storeAdmin, slug, { Foam: 1700, Milk: 4000 });
  expect(statuses).toEqual([201, 201]);
});

test("marks the allergens and labels as checked", async ({
  page,
  store: { slug },
  storeAdmin,
}) => {
  await createIngredient(storeAdmin, slug, "Flour");
  await openIngredients(page, slug);
  const unchecked = rowWith(page, "Flour").getByText("Labels not checked");
  await expect(unchecked).toBeVisible();

  const dialog = await openFromRow(
    page,
    rowWith(page, "Flour"),
    "Edit ingredient",
  );
  await dialog
    .getByRole("checkbox", { name: "Cereals containing gluten (incl. oats)" })
    .check();
  await dialog.getByRole("checkbox", { name: "Labels checked" }).check();
  await confirmDialog(page, "Edit ingredient");

  await expect(unchecked).toBeHidden();
  expect(await ingredientNamed(storeAdmin, slug, "Flour")).toMatchObject({
    allergens: ["Gluten"],
    labelsConfirmed: true,
  });
});

test("deletes ingredients except the ones a recipe still uses", async ({
  page,
  store: { slug },
  storeAdmin,
}) => {
  const used = await createIngredient(storeAdmin, slug, "Used");
  await createRecipe(storeAdmin, slug, "Recipe", { [used.id]: "10" });
  for (const name of ["Alone", "First", "Second"])
    await createIngredient(storeAdmin, slug, name);
  await openIngredients(page, slug);

  for (const [name, message] of [
    ["Used", /^This ingredient is still used in a recipe/],
    ["Alone", "Ingredient Alone deleted"],
  ] as const) {
    await openFromRow(page, rowWith(page, name), "Delete ingredient");
    await confirmDialog(page, "Delete ingredient");
    await expect(page.getByText(message)).toBeVisible();
  }
  await expect(rowWith(page, "Used")).toBeVisible();
  await expect(rowWith(page, "Alone")).toHaveCount(0);

  await chooseMoreAction(page, "Batch Delete Ingredients");
  for (const name of ["First", "Second"])
    await rowWith(page, name).getByRole("checkbox").check();
  await openDialog(page, "Delete Selected Ingredients (2)");
  await confirmDialog(page, "Delete Selected Ingredients (2)");
  await expect(page.getByText("Deleted 2 ingredients")).toBeVisible();
  await expect(page.getByRole("row").nth(1)).toContainText("Used");
  await expect(page.getByRole("row")).toHaveCount(2);
});

test("opens a package, which then expires sooner", async ({
  page,
  store: { slug },
  storeAdmin,
}) => {
  const cream = await createIngredient(storeAdmin, slug, "Cream", {
    inventoryLevel: "0",
    openedShelfLifeDays: 3,
  });
  const inDays = (days: number) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Taipei" }).format(
      Date.now() + days * 24 * 60 * 60 * 1000,
    );
  const unopenedUntil = inDays(30);
  await receive(storeAdmin, slug, cream.id, "2", unopenedUntil);
  await openIngredients(page, slug);
  await rowWith(page, "Cream").getByLabel("View lots").click();
  await page.waitForURL(/\/lots/);
  await expect(page.getByRole("row")).toHaveCount(2);

  await openDialog(page, "Open one package");
  await confirmDialog(page, "Open one package");
  await expect(page.getByText("Opened one package of Cream")).toBeVisible();
  await expect(page.getByRole("row")).toHaveCount(3);

  const lots = await getJson<{ expiresOn: string; remaining: string }[]>(
    storeAdmin,
    `${API_URL}/api/ingredients/${cream.id}/lots`,
  );
  expect(
    lots
      .map(({ expiresOn, remaining }) => ({ expiresOn, remaining }))
      .toSorted((a, b) => a.expiresOn.localeCompare(b.expiresOn)),
  ).toEqual([
    // 開封當天算第一天
    { expiresOn: inDays(2), remaining: "1000.000" },
    { expiresOn: unopenedUntil, remaining: "1000.000" },
  ]);
});

test("holds a lot, then releases it and discards it as unsafe", async ({
  page,
  store: { slug },
  storeAdmin,
}) => {
  const cream = await createIngredient(storeAdmin, slug, "Cream", {
    inventoryLevel: "0",
  });
  await receive(storeAdmin, slug, cream.id, "2", "2099-12-31");
  await receive(storeAdmin, slug, cream.id, "1", "2099-11-30");
  await page.goto(
    `/en/inventory/ingredients/${cream.id}/lots?organization=${slug}`,
  );
  const lot = rowWith(page, "12/31/2099");
  const levelIs = async (inventoryLevel: string) =>
    expect(await ingredientNamed(storeAdmin, slug, "Cream")).toMatchObject({
      inventoryLevel,
    });

  await lot.getByLabel("Put lot on hold").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Confirm" }).click();
  await expect(dialog.getByText("Hold reason is required.")).toBeVisible();
  await dialog.getByRole("textbox", { name: "Hold reason" }).fill("Recalled");
  await confirmDialog(page, "Put lot on hold");
  await expect(page.getByText("Put Cream on hold")).toBeVisible();
  await expect(lot.getByLabel("Release hold")).toBeVisible();
  await levelIs("1000.000");

  await lot.getByLabel("Release hold").click();
  await confirmDialog(page, "Release hold");
  await expect(page.getByText("Released the hold on Cream")).toBeVisible();
  await levelIs("3000.000");

  await lot.getByLabel("Put lot on hold").click();
  await dialog.getByRole("textbox", { name: "Hold reason" }).fill("Recalled");
  await confirmDialog(page, "Put lot on hold");
  await lot.getByLabel("Discard lot").click();
  await confirmDialog(page, "Discard lot");
  await expect(page.getByText("Discarded the Cream on hold")).toBeVisible();
  await expect(lot).toHaveCount(0);
  await levelIs("1000.000");
});
