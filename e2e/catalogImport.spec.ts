import { type Page, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

import type {
  CatalogItem,
  CatalogModifier,
  CatalogModifierGroup,
  CatalogSection,
} from "@/types/catalog";

import { storageStateOf } from "./auth";
import { API_URL, getJson, test } from "./catalogItems";

const CATALOG_URL = `${API_URL}/api/catalog`;

test.use({ storageState: storageStateOf("PLATFORM_ADMIN") });

const openImport = async (page: Page, title: string) => {
  const dialog = page.getByRole("dialog", { name: title });
  // 水合前按下去不會有反應
  await expect(async () => {
    if (!(await dialog.isVisible()))
      await page.getByRole("button", { name: title }).click({ timeout: 1_000 });
    await expect(dialog).toBeVisible({ timeout: 1_000 });
  }).toPass();

  return dialog;
};

const importCsv = async (page: Page, title: string, rows: string[][]) => {
  const dialog = await openImport(page, title);
  await dialog.locator('input[type="file"]').setInputFiles({
    buffer: Buffer.from(rows.map((row) => row.join(",")).join("\n")),
    mimeType: "text/csv",
    name: "catalog.csv",
  });

  return dialog;
};

const namesOf = (field: string) =>
  ["zh-TW", "en", "ja", "ko", "zh-CN"].map(
    (language) => `${field}.${language}`,
  );

test("imports sections, modifiers and items from CSV files", async ({
  page,
  platformAdmin,
}) => {
  test.slow();

  const name = `E2E ${randomUUID().slice(0, 8)}`;
  const names = Array<string>(5).fill(name);
  const find = async <T extends { id: string }>(
    path: string,
    isNamed: (row: T) => boolean,
  ) => {
    const result = await getJson<T[] | { data: T[] }>(
      platformAdmin,
      `${CATALOG_URL}/${path}`,
    );

    return (Array.isArray(result) ? result : result.data).find(isNamed);
  };
  const findSection = () =>
    find<CatalogSection>("sections", (row) => row.name?.en === name);
  const findGroup = () =>
    find<CatalogModifierGroup>(
      "modifier-groups",
      (row) => row.displayName?.en === name,
    );

  await page.goto("/en/catalog/sections");

  await test.step("the downloaded template passes its own check", async () => {
    const dialog = await openImport(page, "Import sections CSV");
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      dialog.getByRole("button", { name: "Download template" }).click(),
    ]);
    const template = await readFile(await download.path());
    await dialog.locator('input[type="file"]').setInputFiles({
      buffer: template,
      mimeType: "text/csv",
      name: "template.csv",
    });
    await expect(dialog.getByText(/, 0 rows with errors$/)).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toBeHidden();
  });

  await test.step("a file with an error is not imported", async () => {
    const dialog = await importCsv(page, "Import sections CSV", [
      namesOf("name"),
      names,
      [name, "", "", "", ""],
    ]);
    await expect(dialog.getByText(/with errors$/)).not.toContainText(
      ", 0 rows",
    );
    await dialog.getByRole("button", { name: "Confirm" }).click();
    await expect(
      dialog.getByText(
        "Please fix the errors in the file, then choose it again.",
      ),
    ).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toBeHidden();
    expect(await findSection()).toBeUndefined();
  });

  const importRow = async (title: string, header: string[], row: string[]) => {
    const dialog = await importCsv(page, title, [header, row]);
    await expect(
      dialog.getByText("1 to create, 0 to update, 0 rows with errors"),
    ).toBeVisible();

    return async () => {
      await dialog.getByRole("button", { name: "Confirm" }).click();
      await expect(dialog).toBeHidden();
    };
  };

  await test.step("the preview writes nothing until it is confirmed", async () => {
    const confirm = await importRow(
      "Import sections CSV",
      namesOf("name"),
      names,
    );
    expect(await findSection()).toBeUndefined();
    await confirm();
    expect(await findSection()).toBeDefined();
  });
  const section = await findSection();

  await page.goto("/en/catalog/modifier-groups");
  await test.step("modifier groups", async () => {
    const confirm = await importRow(
      "Import modifier groups CSV",
      [...namesOf("displayName"), "minSelectionCount", "maxSelectionCount"],
      [...names, "0", "2"],
    );
    await confirm();
  });
  const group = await findGroup();
  expect(group).toMatchObject({ maxSelectionCount: 2, minSelectionCount: 0 });

  await test.step("modifiers with a price adjustment", async () => {
    const confirm = await importRow(
      "Import modifiers CSV",
      ["group", ...namesOf("displayName"), "priceAdjustment"],
      [name, ...names, "25"],
    );
    await confirm();
    expect(
      await find<CatalogModifier>(
        `modifier-groups/${group?.id}/modifiers`,
        (row) => row.displayName?.en === name,
      ),
    ).toMatchObject({ priceAdjustment: "25.00" });
  });

  await page.goto("/en/catalog/sections");
  await test.step("items with a suggested price", async () => {
    const confirm = await importRow(
      "Import items CSV",
      ["section", ...namesOf("name"), "suggestedPrice", "modifierGroups"],
      [name, ...names, "140", name],
    );
    await confirm();
  });
  const item = await find<CatalogItem>(
    `sections/${section?.id}/items`,
    (row) => row.name?.en === name,
  );
  expect(item).toMatchObject({
    modifierGroupIds: [group?.id],
    suggestedPrice: "140.00",
  });

  for (const path of [
    `items/${item?.id}`,
    `sections/${section?.id}`,
    `modifier-groups/${group?.id}`,
  ])
    expect((await platformAdmin.delete(`${CATALOG_URL}/${path}`)).ok()).toBe(
      true,
    );
});
