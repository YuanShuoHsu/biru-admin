import { type APIRequestContext, type Page, expect } from "@playwright/test";

import type { CatalogItem, CatalogModifier } from "@/types/catalog";

import { storageStateOf } from "./auth";
import { API_URL, STORE_URL, test as base, getJson } from "./catalogItems";
import { confirmDialog, openDialog, openFromRow, rowOf } from "./dialogs";
import { localized } from "./ingredients";
import { json } from "./staff";
import { test as storeTest } from "./stores";

const CATALOG_URL = `${API_URL}/api/catalog`;

// 最後一個測試用自己門市的平台管理員，不能整個檔案共用登入
const test = base.extend({
  storageState: storageStateOf("PLATFORM_ADMIN"),
});

const create = async (request: APIRequestContext, path: string, data: object) =>
  json<{ id: string }>(await request.post(`${CATALOG_URL}/${path}`, { data }));

const remove = async (request: APIRequestContext, path: string) =>
  json(await request.delete(`${CATALOG_URL}/${path}`));

const chooseOption = async (page: Page, name: string) =>
  page.getByRole("option", { exact: true, name }).click();

// 拖曳要先移動一小段才會開始
const dragRow = async (page: Page, from: string, to: string) => {
  const centerOf = async (name: string) => {
    const box = await rowOf(page, name)
      .getByTestId("DragIndicatorIcon")
      .boundingBox();
    if (!box) throw new Error(`Missing drag handle of ${name}`);

    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const [start, end] = [await centerOf(from), await centerOf(to)];

  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x, start.y + 10, { steps: 5 });
  await page.mouse.move(end.x, end.y + 5, { steps: 20 });
  await page.mouse.up();
};

test("sets how an item is served, its modifiers and add-ons", async ({
  catalog,
  page,
  platformAdmin,
}) => {
  await page.goto(`/en/catalog/sections/${catalog.sectionId}`);
  const dialog = await openFromRow(
    page,
    rowOf(page, catalog.name),
    "Edit item",
  );

  for (const temperature of ["Hot", "Iced"])
    await dialog.getByRole("checkbox", { name: temperature }).check();
  await dialog.getByRole("combobox", { name: "Recommended ice" }).click();
  await chooseOption(page, "Less ice");
  await dialog
    .getByRole("combobox", { exact: true, name: "Sweetness" })
    .click();
  await chooseOption(page, "Adjustable");
  await dialog.getByRole("combobox", { name: "Recommended sweetness" }).click();
  await chooseOption(page, "Half sugar");
  await dialog.getByRole("combobox", { name: "Modifiers not offered" }).click();
  await chooseOption(page, catalog.name);
  await dialog.getByRole("combobox", { name: "Add-ons" }).fill("Cookie");
  await chooseOption(page, "Cookie");
  await dialog.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByText(`Item ${catalog.name} updated`)).toBeVisible();

  expect(
    await getJson<CatalogItem>(
      platformAdmin,
      `${CATALOG_URL}/items/${catalog.itemId}`,
    ),
  ).toMatchObject({
    addOns: [{ price: null }],
    excludedModifierIds: [catalog.modifierId],
    recommendedServingTemperatureLevel: "LessIce",
    recommendedSweetnessLevel: "HalfSugar",
    servingTemperatures: ["Iced", "Hot"],
    sweetness: "Adjustable",
  });
});

test("moves an item to another section, then stops supplying it", async ({
  catalog,
  page,
  platformAdmin,
}) => {
  const targetName = `${catalog.name} moved`;
  const { id: targetId } = await create(platformAdmin, "sections", {
    name: localized(targetName),
  });

  await page.goto(`/en/catalog/sections/${catalog.sectionId}`);
  const row = rowOf(page, catalog.name);
  const moving = await openFromRow(page, row, "Edit item");
  await moving.getByRole("combobox", { name: "Section" }).click();
  await chooseOption(page, targetName);
  await moving.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByText(`Item ${catalog.name} updated`)).toBeVisible();
  await expect(row).toHaveCount(0);

  await page.goto(`/en/catalog/sections/${targetId}`);
  const stopping = await openFromRow(page, row, "Edit item");
  await stopping.getByRole("switch", { name: "Discontinued" }).check();
  await stopping.getByRole("button", { name: "Confirm" }).click();
  await expect(row.getByText("Discontinued")).toBeVisible();

  // 停止供應的品項，門市不能上架
  const listed = await platformAdmin.post(`${STORE_URL}/menu-items`, {
    data: { catalogItemId: catalog.itemId, offer: { price: "100" } },
  });
  expect(listed.ok()).toBe(false);

  const moved = await platformAdmin.patch(
    `${CATALOG_URL}/items/${catalog.itemId}`,
    { data: { catalogSectionId: catalog.sectionId } },
  );
  expect(moved.ok(), await moved.text()).toBe(true);
  await remove(platformAdmin, `sections/${targetId}`);
});

test("drags items into another order", async ({
  catalog,
  page,
  platformAdmin,
}) => {
  const itemsPath = `sections/${catalog.sectionId}/items`;
  const names = async () =>
    (
      await getJson<{ data: CatalogItem[] }>(
        platformAdmin,
        `${CATALOG_URL}/${itemsPath}`,
      )
    ).data.map(({ name }) => name.en);
  const otherName = `${catalog.name} other`;
  const { id: otherId } = await create(platformAdmin, itemsPath, {
    name: localized(otherName),
  });
  const [top, bottom] = (await names()) as string[];

  await page.goto(`/en/catalog/sections/${catalog.sectionId}`);
  await expect(rowOf(page, top)).toBeVisible();
  const save = page.getByRole("button", { name: "Save Items Reorder" });
  await expect(async () => {
    if (!(await save.isVisible()))
      await page
        .getByRole("button", { name: "Reorder Items" })
        .click({ timeout: 1_000 });
    await expect(save).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await dragRow(page, top, bottom);
  await save.click();
  await confirmDialog(page, "Save Items Reorder");
  await expect(page.getByText("Reorder saved")).toBeVisible();
  expect(await names()).toEqual([bottom, top]);

  await remove(platformAdmin, `items/${otherId}`);
});

test("sets a modifier's cup, its rules and the group's limits", async ({
  catalog,
  page,
  platformAdmin,
}) => {
  // 規則只能指定別的群組的選項
  const otherName = `${catalog.name} other`;
  const { id: otherGroupId } = await create(platformAdmin, "modifier-groups", {
    displayName: localized(otherName),
    maxSelectionCount: 1,
    minSelectionCount: 0,
  });
  const { id: otherId } = await create(
    platformAdmin,
    `modifier-groups/${otherGroupId}/modifiers`,
    { displayName: localized(otherName) },
  );
  const modifier = () =>
    getJson<CatalogModifier>(
      platformAdmin,
      `${CATALOG_URL}/modifiers/${catalog.modifierId}`,
    );

  await page.goto(`/en/catalog/modifier-groups/${catalog.modifierGroupId}`);
  const row = rowOf(page, catalog.name);
  await test.step("cup and rules", async () => {
    const dialog = await openFromRow(page, row, "Edit modifier");
    await dialog.getByRole("combobox", { name: "Cup size" }).click();
    await chooseOption(page, "16 oz");
    await dialog.getByRole("combobox", { name: "Cup seal" }).click();
    await chooseOption(page, "Sealing film");
    await dialog.getByRole("switch", { name: "Customer's own cup" }).check();
    await dialog
      .getByRole("combobox", { name: "Cannot be combined with" })
      .fill(otherName);
    await chooseOption(page, otherName);
    await dialog.getByRole("button", { name: "Confirm" }).click();
    await expect(
      page.getByText(`Modifier ${catalog.name} updated`),
    ).toBeVisible();
    expect(await modifier()).toMatchObject({
      cupSeal: "film",
      cupSize: "16oz",
      customerProvidedCup: true,
      excludesModifierIds: [otherId],
    });
  });

  await test.step("temperatures of the whole group", async () => {
    const dialog = await openDialog(
      page,
      "Set serving temperatures for all modifiers",
    );
    await dialog.getByRole("checkbox", { name: "Iced" }).check();
    await dialog.getByRole("button", { name: "Confirm" }).click();
    await expect(
      page.getByText("Serving temperatures updated for all modifiers"),
    ).toBeVisible();
    expect(await modifier()).toMatchObject({ servingTemperatures: ["Iced"] });
  });

  await test.step("how many can be chosen", async () => {
    await page.goto("/en/catalog/modifier-groups");
    const dialog = await openFromRow(
      page,
      rowOf(page, otherName),
      "Edit modifier group",
    );
    await dialog.getByRole("textbox", { name: "Min selections" }).fill("1");
    await dialog.getByRole("textbox", { name: "Max selections" }).fill("2");
    await dialog.getByRole("button", { name: "Confirm" }).click();
    await expect(
      page.getByText(`Modifier group ${otherName} updated`),
    ).toBeVisible();
    expect(
      await getJson(
        platformAdmin,
        `${CATALOG_URL}/modifier-groups/${otherGroupId}`,
      ),
    ).toMatchObject({ maxSelectionCount: 2, minSelectionCount: 1 });
  });

  // 還有規則指向的選項不能刪
  await json(
    await platformAdmin.patch(
      `${CATALOG_URL}/modifiers/${catalog.modifierId}`,
      { data: { excludesModifierIds: [] } },
    ),
  );
  await remove(platformAdmin, `modifier-groups/${otherGroupId}`);
});

storeTest(
  "promotes a store's own section to the brand",
  async ({ page, store, storeAdmin }) => {
    const storeUrl = `${API_URL}/api/organizations/${store.slug}`;
    await json(
      await storeAdmin.patch(
        `${API_URL}/api/organizations/${store.id}/menu-settings`,
        { data: { allowLocalItems: true } },
      ),
    );
    const { id } = await json<{ id: string }>(
      await storeAdmin.post(`${storeUrl}/catalog/sections`, {
        data: { name: localized(store.name) },
      }),
    );

    await page.goto("/en/catalog/sections");
    await openFromRow(page, rowOf(page, store.name), "Promote to brand");
    await confirmDialog(page, "Promote to brand");
    await expect(
      page.getByText(`${store.name} promoted to the brand`),
    ).toBeVisible();
    expect(
      await getJson(storeAdmin, `${CATALOG_URL}/sections/${id}`),
    ).toMatchObject({ ownerOrganizationId: null });

    await remove(storeAdmin, `sections/${id}`);
  },
);
