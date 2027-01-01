import { type Page, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

import type { Recipe } from "@/types/inventory";

import { API_URL, getJson } from "./catalogItems";
import { chooseMoreAction, openDialog } from "./dialogs";
import { ingredientNamed } from "./ingredients";
import { test } from "./stores";

const nameColumns = ["zh-TW", "en", "ja", "ko", "zh-CN"].map(
  (language) => `name.${language}`,
);

const openImport = async (page: Page, tab: string, slug: string) => {
  await page.goto(`/en/inventory/${tab}?organization=${slug}`);

  if (tab === "recipes") return openDialog(page, "Import CSV");

  await chooseMoreAction(page, "Import CSV");

  return page.getByRole("dialog", { name: "Import CSV" });
};

const importRows = async (
  page: Page,
  tab: string,
  slug: string,
  rows: string[][],
  summary: string,
) => {
  const dialog = await openImport(page, tab, slug);
  await dialog.locator('input[type="file"]').setInputFiles({
    buffer: Buffer.from(rows.map((row) => row.join(",")).join("\n")),
    mimeType: "text/csv",
    name: `${tab}.csv`,
  });
  await expect(dialog.getByText(summary)).toBeVisible();

  return dialog;
};

test("imports suppliers, ingredients and recipes from CSV files", async ({
  page,
  store: { slug },
  storeAdmin,
}) => {
  test.slow();

  const storeUrl = `${API_URL}/api/organizations/${slug}`;
  const run = async (
    tab: string,
    rows: string[][],
    summary = "1 to create, 0 to update, 0 rows with errors",
  ) => {
    const dialog = await importRows(page, tab, slug, rows, summary);

    return async () => {
      await dialog.getByRole("button", { name: "Confirm" }).click();
      await expect(dialog).toBeHidden();
    };
  };
  const recipes = async () =>
    (await getJson<{ data: Recipe[] }>(storeAdmin, `${storeUrl}/recipes`)).data;

  // 食材和食譜範本裡的供應商、食材要先建立，新門市每列都會提醒
  await test.step("each downloaded template can be checked", async () => {
    for (const [tab, summary] of [
      ["suppliers", "1 to create, 0 to update, 0 rows with errors"],
      ["ingredients", "0 to create, 0 to update, 2 rows with errors"],
      ["recipes", "0 to create, 0 to update, 2 rows with errors"],
    ]) {
      const dialog = await openImport(page, tab, slug);
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        dialog.getByRole("button", { name: "Download template" }).click(),
      ]);
      await dialog.locator('input[type="file"]').setInputFiles({
        buffer: await readFile(await download.path()),
        mimeType: "text/csv",
        name: "template.csv",
      });
      await expect(dialog.getByText(summary)).toBeVisible();
    }
  });

  await test.step("suppliers", async () => {
    const confirm = await run("suppliers", [
      ["name", "email", "leadDays"],
      ["Dairy", "dairy@e2e.test", "2"],
    ]);
    await confirm();
    expect(
      (await getJson<{ data: object[] }>(storeAdmin, `${storeUrl}/suppliers`))
        .data,
    ).toMatchObject([{ email: "dairy@e2e.test", leadDays: 2, name: "Dairy" }]);
  });

  const header = [
    ...nameColumns,
    "supplier",
    "unitCode",
    "price",
    "eligibleQuantity",
    "eligibleQuantityUnitCode",
  ];
  const milk = (price: string) => [
    header,
    [...Array<string>(5).fill("Milk"), "Dairy", "GRM", price, "1000", "GRM"],
  ];

  await test.step("the preview of ingredients writes nothing", async () => {
    const confirm = await run("ingredients", milk("90"));
    expect(await ingredientNamed(storeAdmin, slug, "Milk")).toBeUndefined();
    await confirm();
    expect(await ingredientNamed(storeAdmin, slug, "Milk")).toMatchObject({
      price: "90.00",
    });
  });

  await test.step("the same name updates the ingredient", async () => {
    const confirm = await run(
      "ingredients",
      milk("110"),
      "0 to create, 1 to update, 0 rows with errors",
    );
    await confirm();
    expect(await ingredientNamed(storeAdmin, slug, "Milk")).toMatchObject({
      price: "110.00",
    });
  });

  const recipeRows = (ingredients: string) => [
    [...nameColumns, "ingredients"],
    [...Array<string>(5).fill("Latte base"), ingredients],
  ];

  await test.step("a recipe with an unknown ingredient is not imported", async () => {
    const dialog = await importRows(
      page,
      "recipes",
      slug,
      recipeRows("Cream=200"),
      "0 to create, 0 to update, 1 row with errors",
    );
    await dialog.getByRole("button", { name: "Confirm" }).click();
    await expect(
      dialog.getByText(
        "Please fix the errors in the file, then choose it again.",
      ),
    ).toBeVisible();
    expect(await recipes()).toEqual([]);
  });

  await test.step("recipes", async () => {
    const confirm = await run("recipes", recipeRows("Milk=200"));
    await confirm();
    expect(await recipes()).toMatchObject([{ name: { en: "Latte base" } }]);
  });
});
