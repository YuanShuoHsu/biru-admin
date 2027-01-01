import {
  type APIRequestContext,
  type Locator,
  type Page,
  expect,
  mergeTests,
} from "@playwright/test";

import type {
  CatalogItem,
  CatalogItemComboGroupListResponse,
} from "@/types/catalog";

import { API_URL, test as catalogTest, getJson } from "./catalogItems";
import {
  confirmDialog,
  fillLocalizedText,
  openDialog,
  openFromRow,
  reorderRows,
  rowOf,
} from "./dialogs";
import { localized } from "./ingredients";
import { json } from "./staff";
import { test as storeTest } from "./stores";
import {
  moveStoreOrder,
  openAllDay,
  placeCounterOrder,
  storeUrlOf,
} from "./storeOrders";

const CATALOG_URL = `${API_URL}/api/catalog`;

// 門市的單點價；套餐是目錄的測試品項
const PRICES = { drink: "90", latte: "120", set: "200", snack: "60" };

type Listing = keyof typeof PRICES;
type Listings = Record<
  Listing,
  { catalogItemId: string; menuItemId: string; name: string }
>;

const createItem = async (
  platformAdmin: APIRequestContext,
  sectionId: string,
  name: string,
) =>
  (
    await json<{ id: string }>(
      await platformAdmin.post(`${CATALOG_URL}/sections/${sectionId}/items`, {
        data: { name: localized(name) },
      }),
    )
  ).id;

const deleteItem = async (platformAdmin: APIRequestContext, id: string) =>
  json(await platformAdmin.delete(`${CATALOG_URL}/items/${id}`));

const test = mergeTests(catalogTest, storeTest).extend<{ listings: Listings }>({
  listings: async ({ catalog, platformAdmin, store, storeAdmin }, provide) => {
    await openAllDay(storeAdmin, store);
    const offerIds: string[] = [];
    const list = async (key: Listing) => {
      const name = key === "set" ? catalog.name : `${catalog.name} ${key}`;
      const catalogItemId =
        key === "set"
          ? catalog.itemId
          : await createItem(platformAdmin, catalog.sectionId, name);
      const { id, offer } = await json<{ id: string; offer: { id: string } }>(
        await storeAdmin.post(`${storeUrlOf(store.slug)}/menu-items`, {
          data: { catalogItemId, offer: { price: PRICES[key] } },
        }),
      );
      offerIds.push(offer.id);

      return { catalogItemId, menuItemId: id, name };
    };
    const listings = {
      drink: await list("drink"),
      latte: await list("latte"),
      set: await list("set"),
      snack: await list("snack"),
    };

    await provide(listings);

    // 還在販售的品項不能刪，先下架；套餐由 catalog 刪
    for (const id of offerIds)
      await json(
        await storeAdmin.patch(`${API_URL}/api/offers/${id}/availability`, {
          data: { availability: "Discontinued" },
        }),
      );
    for (const { catalogItemId } of [
      listings.drink,
      listings.latte,
      listings.snack,
    ])
      await deleteItem(platformAdmin, catalogItemId);
  },
});

const pick = async (
  page: Page,
  dialog: Locator,
  label: string,
  name: string,
) => {
  await dialog.getByRole("combobox", { name: label }).fill(name);
  await page.getByRole("option", { exact: true, name }).click();
};

const comboGroupsOf = async (
  request: APIRequestContext,
  catalogItemId: string,
) =>
  (
    await getJson<CatalogItemComboGroupListResponse>(
      request,
      `${CATALOG_URL}/items/${catalogItemId}/combo-groups`,
    )
  ).data;

// 看板上的品項和應收現金，就是客人下單的內容和金額；看完取消，門市才能停業
const expectOnBoard = async (
  page: Page,
  storeAdmin: APIRequestContext,
  slug: string,
  orderId: string,
  {
    cashDue,
    choices,
    name,
  }: { cashDue: string; choices: string[]; name: string },
) => {
  await page.goto(`/en/orders/board?organization=${slug}`);
  const card = page.getByRole("listitem").filter({ hasText: name });
  await expect(card).toContainText(
    new RegExp(`^${[`${name} × 2`, ...choices].join("\\n+")}$`, "m"),
    { useInnerText: true },
  );
  await expect(card).toContainText(`Cash due ${cashDue}`);
  await moveStoreOrder(storeAdmin, slug, orderId, "OrderCancelled");
};

test("builds a set meal and charges an order by the chosen items", async ({
  listings: { drink, latte, set, snack },
  catalog: { sectionId },
  page,
  playwright,
  store: { slug },
  storeAdmin,
}) => {
  test.slow();

  const drinks = `${set.name} drinks`;
  const snacks = `${set.name} snacks`;

  await test.step("add a group of drinks", async () => {
    await page.goto(`/en/catalog/sections/${sectionId}`);
    await rowOf(page, set.name)
      .getByRole("link", { name: "View set meal groups" })
      .click();
    const dialog = await openDialog(page, "Add set meal group");
    await fillLocalizedText(dialog, "Group name", drinks);
    await dialog
      .getByRole("textbox", { name: "Item price included in the set" })
      .fill("100");
    for (const { name } of [drink, latte])
      await pick(page, dialog, "Choices", name);
    await confirmDialog(page, "Add set meal group");
    await expect(
      page.getByText(`Set meal group ${drinks} created`),
    ).toBeVisible();
  });

  await test.step("add optional snacks, then set their surcharge", async () => {
    const adding = await openDialog(page, "Add set meal group");
    await fillLocalizedText(adding, "Group name", snacks);
    await adding.getByRole("textbox", { name: "Max selections" }).fill("2");
    await adding.getByRole("textbox", { name: "Min selections" }).fill("2");
    await pick(page, adding, "Choices", snack.name);
    await adding.getByRole("button", { name: "Confirm" }).click();
    await expect(
      page.getByText("There are fewer items to choose from than the minimum"),
    ).toBeVisible();
    await adding.getByRole("textbox", { name: "Min selections" }).fill("0");
    await confirmDialog(page, "Add set meal group");
    await expect(
      page.getByText(`Set meal group ${snacks} created`),
    ).toBeVisible();

    const editing = await openFromRow(
      page,
      rowOf(page, snacks),
      "Edit set meal group",
    );
    await editing.getByRole("textbox", { name: "Fixed surcharge" }).fill("40");
    await confirmDialog(page, "Edit set meal group");
    await expect(
      page.getByText(`Set meal group ${snacks} updated`),
    ).toBeVisible();
  });

  // 新的群組排在最前面
  await test.step("drag the snacks below the drinks", async () => {
    await reorderRows(page, "Set Meal Groups", snacks, drinks);
  });

  const [drinkGroup, snackGroup] = await comboGroupsOf(
    storeAdmin,
    set.catalogItemId,
  );
  expect(snackGroup).toMatchObject({
    choices: [{ catalogItemId: snack.catalogItemId, priceAdjustment: "40.00" }],
    displayName: { en: snacks },
    includedPrice: null,
    maxSelectionCount: 2,
    minSelectionCount: 0,
  });
  expect(drinkGroup).toMatchObject({
    choices: [
      { catalogItemId: drink.catalogItemId, priceAdjustment: null },
      { catalogItemId: latte.catalogItemId, priceAdjustment: null },
    ],
    displayName: { en: drinks },
    includedPrice: "100.00",
    maxSelectionCount: 1,
    minSelectionCount: 1,
  });

  await test.step("order it", async () => {
    // 一份是套餐 200、拿鐵超過內含價的 20、點心加價 40
    const { id } = await placeCounterOrder(playwright, storeAdmin, slug, {
      addOns: [
        { comboGroupId: snackGroup.id, menuItemId: snack.menuItemId },
        { comboGroupId: drinkGroup.id, menuItemId: latte.menuItemId },
      ],
      email: "guest@e2e.test",
      menuItemId: set.menuItemId,
    });
    await expectOnBoard(page, storeAdmin, slug, id, {
      cashDue: "NT$520",
      choices: [`${snacks}: ${snack.name}`, `${drinks}: ${latte.name}`],
      name: set.name,
    });
  });

  await test.step("delete the snacks", async () => {
    await page.goto(
      `/en/catalog/sections/${sectionId}/${set.catalogItemId}/combo-groups`,
    );
    await openFromRow(page, rowOf(page, snacks), "Delete set meal group");
    await confirmDialog(page, "Delete set meal group");
    await expect(
      page.getByText(`Set meal group ${snacks} deleted`),
    ).toBeVisible();
    expect(await comboGroupsOf(storeAdmin, set.catalogItemId)).toMatchObject([
      { id: drinkGroup.id },
    ]);
  });
});

test("charges the add-on price unless the item is cheaper on its own", async ({
  listings: { drink, latte, set },
  catalog: { sectionId },
  page,
  playwright,
  store: { slug },
  storeAdmin,
}) => {
  test.slow();

  await page.goto(`/en/catalog/sections/${sectionId}`);
  const dialog = await openFromRow(page, rowOf(page, set.name), "Edit item");
  for (const { name } of [drink, latte])
    await pick(page, dialog, "Add-ons", name);
  const prices = dialog.getByRole("textbox", { name: "Add-on price" });
  await prices.nth(0).fill("30");
  await prices.nth(1).fill("150");
  await confirmDialog(page, "Edit item");
  await expect(page.getByText(`Item ${set.name} updated`)).toBeVisible();
  expect(
    await getJson<CatalogItem>(
      storeAdmin,
      `${CATALOG_URL}/items/${set.catalogItemId}`,
    ),
  ).toMatchObject({
    addOns: [
      { catalogItemId: drink.catalogItemId, price: "30.00" },
      { catalogItemId: latte.catalogItemId, price: "150.00" },
    ],
  });

  // 一份是品項 200、加購價 30，和比加購價 150 便宜的單點價 120
  const { id } = await placeCounterOrder(playwright, storeAdmin, slug, {
    addOns: [
      { menuItemId: drink.menuItemId },
      { menuItemId: latte.menuItemId },
    ],
    email: "guest@e2e.test",
    menuItemId: set.menuItemId,
  });
  await expectOnBoard(page, storeAdmin, slug, id, {
    cashDue: "NT$700",
    choices: [`Add-ons: ${drink.name}`, `Add-ons: ${latte.name}`],
    name: set.name,
  });
});

test("names the set meals that lose a choice before discontinuing or deleting it", async ({
  catalog: { itemId, name, sectionId },
  page,
  platformAdmin,
}) => {
  const choice = `${name} drink`;
  const choiceId = await createItem(platformAdmin, sectionId, choice);
  await json(
    await platformAdmin.post(`${CATALOG_URL}/items/${itemId}/combo-groups`, {
      data: {
        choices: [{ catalogItemId: choiceId }],
        displayName: localized(name),
      },
    }),
  );

  await page.goto(`/en/catalog/sections/${sectionId}`);
  const row = rowOf(page, choice);
  const editing = await openFromRow(page, row, "Edit item");
  await editing.getByRole("switch", { name: "Discontinued" }).check();
  await expect(
    editing.getByText(
      `customers can't choose it once it's discontinued: ${name}.`,
    ),
  ).toBeVisible();
  await confirmDialog(page, "Edit item");
  await expect(row.getByText("Discontinued")).toBeVisible();

  const deleting = await openFromRow(page, row, "Delete item");
  await expect(
    deleting.getByText(
      `This item will also be removed from the choices of these set meals: ${name}.`,
    ),
  ).toBeVisible();
  await confirmDialog(page, "Delete item");
  await expect(page.getByText(`Item ${choice} deleted`)).toBeVisible();

  await page.goto(`/en/catalog/sections/${sectionId}/${itemId}/combo-groups`);
  await expect(
    page.getByText(
      `Not enough choices to meet the minimum selections of ${name}, so this set meal shows as sold out`,
    ),
  ).toBeVisible();
});
