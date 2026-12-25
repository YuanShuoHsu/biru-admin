import { type Locator, expect } from "@playwright/test";

import type { CatalogItem } from "@/types/catalog";

import { storageStateOf } from "./auth";
import { API_URL, getJson, localized, test } from "./catalogItems";
import { confirmDialog, openRowDialog, rowOf } from "./dialogs";

const CATALOG_URL = `${API_URL}/api/catalog`;

test.use({ storageState: storageStateOf("PLATFORM_ADMIN") });

const fillFacts = async (
  dialog: Locator,
  cupSize: string,
  [sugar, calories, caffeine]: [string, string, string],
) => {
  for (const [label, value] of [
    ["Max sugar (g)", sugar],
    ["Max calories (kcal)", calories],
    ["Max caffeine (mg)", caffeine],
  ])
    await dialog
      .getByRole("textbox", { name: `${cupSize}: ${label}` })
      .fill(value);
};

test("fills in the drink labels of every cup size", async ({
  catalog: { itemId, modifierId, name, sectionId },
  page,
  platformAdmin,
}) => {
  test.slow();

  const response = await platformAdmin.patch(
    `${CATALOG_URL}/modifiers/${modifierId}`,
    { data: { cupSize: "16oz" } },
  );
  expect(response.ok(), await response.text()).toBe(true);

  // 匯入的英文說明會超過 200 字，後台也要能存
  const describeResponse = await platformAdmin.patch(
    `${CATALOG_URL}/items/${itemId}`,
    { data: { description: localized("a".repeat(400)) } },
  );
  expect(describeResponse.ok(), await describeResponse.text()).toBe(true);

  await page.goto(`/en/catalog/sections/${sectionId}`);
  const row = rowOf(page, name);
  await expect(row).toBeVisible();
  await expect(row.getByText("Incomplete", { exact: true })).toHaveCount(0);

  const dialog = await openRowDialog(page, name, "Edit item");
  await dialog.getByRole("checkbox", { name: "Iced" }).check();
  await fillFacts(dialog, "12 oz", ["39", "298", "234"]);
  const coffeeOrigin = dialog.getByRole("combobox", { name: /^Coffee origin/ });
  for (const country of ["Brazil", "Colombia"]) {
    await coffeeOrigin.fill(country);
    await page.getByRole("option", { name: country }).click();
    await expect(coffeeOrigin).toHaveValue("");
  }
  await dialog
    .getByRole("listitem")
    .filter({ hasText: "Colombia" })
    .getByRole("button", { name: "Move up" })
    .click();
  await confirmDialog(page, "Edit item");
  await expect(row.getByText("Incomplete", { exact: true })).toBeVisible();

  await openRowDialog(page, name, "Edit item");
  await expect(
    dialog.getByRole("textbox", { name: "12 oz: Max sugar (g)" }),
  ).toHaveValue("39");
  await fillFacts(dialog, "16 oz", ["53", "394", "0"]);
  await confirmDialog(page, "Edit item");
  await expect(row.getByText("Complete", { exact: true })).toBeVisible();

  const { drinkFacts, ingredientOrigins } = await getJson<CatalogItem>(
    platformAdmin,
    `${CATALOG_URL}/items/${itemId}`,
  );
  expect({ drinkFacts, ingredientOrigins }).toEqual({
    drinkFacts: [
      {
        caffeineMaxMg: 234,
        caloriesMaxKcal: 298,
        cupSize: "12oz",
        sugarMaxG: 39,
      },
      {
        caffeineMaxMg: 0,
        caloriesMaxKcal: 394,
        cupSize: "16oz",
        sugarMaxG: 53,
      },
    ],
    ingredientOrigins: { coffee: ["CO", "BR"] },
  });
});
