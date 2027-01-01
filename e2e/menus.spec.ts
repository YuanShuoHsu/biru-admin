import { type Locator, type Page, expect } from "@playwright/test";

import type {
  CatalogItem,
  CatalogModifier,
  StoreCatalogModifier,
  StoreCatalogSection,
} from "@/types/catalog";
import type { MenuItem } from "@/types/menus";
import type { KitchenStation } from "@/types/orders";

import { storageStateOf } from "./auth";
import {
  API_URL,
  STORE_URL,
  getJson,
  listItem,
  listingOf,
  test,
} from "./catalogItems";
import {
  confirmDialog,
  fillLocalizedText,
  openDialog,
  openRowDialog,
  rowOf,
} from "./dialogs";

const listingsPath = (name: string) =>
  `/en/menus/listings?${new URLSearchParams({ organization: "e2e-store", quickFilterValue: name })}`;

const choose = async (
  page: Page,
  dialog: Locator,
  field: string,
  option: string,
) => {
  await dialog.getByRole("combobox", { name: field }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
};

test.describe("as the platform admin", () => {
  test.use({ storageState: storageStateOf("PLATFORM_ADMIN") });

  test("edits the brand's dining guidelines for every store", async ({
    isMobile,
    page,
  }) => {
    test.skip(isMobile, "全品牌共用一份用餐須知，兩個 project 同時改會互蓋");

    const title = `Guidelines ${crypto.randomUUID().slice(0, 8)}`;
    await page.goto("/en/dining-rules");
    const dialog = await openDialog(page, "Edit dining guidelines");
    const details = dialog.getByRole("textbox", { name: "Full guidelines" });
    const savedDetails = await details.inputValue();
    expect(savedDetails).not.toBe("");

    await fillLocalizedText(dialog, "Title", title);
    await fillLocalizedText(dialog, "Tags", "PetFriendly #Outlets");
    await fillLocalizedText(dialog, "Key rules", "・One item per guest");
    await expect(
      dialog.getByText("PetFriendly", { exact: true }),
    ).toBeVisible();
    await expect(dialog.getByText("Outlets", { exact: true })).toBeVisible();
    await confirmDialog(page, "Edit dining guidelines");

    await expect(page.getByRole("heading", { name: title })).toBeVisible();
    await expect(page.getByText("・One item per guest")).toBeVisible();

    await openDialog(page, "Edit dining guidelines");
    await dialog.getByRole("tab", { name: "English" }).click();
    await expect(dialog.getByRole("textbox", { name: "Tags" })).toHaveValue(
      "PetFriendly Outlets",
    );
    await expect(
      dialog.getByRole("textbox", { name: "Key rules" }),
    ).toHaveValue("・One item per guest");
    await dialog.getByRole("tab", { name: "Traditional Chinese" }).click();
    await expect(details).toHaveValue(savedDetails);
  });
});

test.describe("as a store admin", () => {
  test.use({ storageState: storageStateOf("ADMIN") });

  test("lists an item with the store's own price and limits", async ({
    catalog: { name },
    page,
  }) => {
    test.slow();

    await page.goto(listingsPath(name));
    const dialog = await openRowDialog(page, name, "List item");
    await dialog
      .getByRole("textbox", { name: "Price (optional)", exact: true })
      .fill("110");

    await dialog.getByRole("checkbox", { name: "Online pickup" }).uncheck();
    await dialog.getByRole("textbox", { name: "Inventory unit" }).fill("cup");
    await dialog.getByRole("textbox", { name: "Daily limit" }).fill("20");
    await dialog.getByRole("textbox", { name: "Purchase limit" }).fill("3");
    await dialog.getByRole("textbox", { name: "Preparation time" }).fill("8");
    await confirmDialog(page, "List item");
    await expect(rowOf(page, name)).toContainText("Listed");

    const listing = await listingOf(page.request, name);
    const { availableModes, offer } = await getJson<MenuItem>(
      page.request,
      `${API_URL}/api/menu-items/${listing?.menuItemId}`,
    );
    expect(availableModes).not.toContain("pickup");
    expect(availableModes).toContain("counter");
    expect(offer).toMatchObject({
      availability: "InStock",
      dailyLimit: 20,
      deliveryLeadTimeMinutes: 8,
      eligibleQuantity: { maxValue: 3 },
      inventoryLevel: { unitText: "cup", value: 20 },
      price: "110.00",
    });
  });

  test("changes the store's price and goes back to the brand price", async ({
    catalog: { itemId, name },
    page,
    platformAdmin,
  }) => {
    await listItem(platformAdmin, itemId);
    await page.goto(listingsPath(name));
    await expect(rowOf(page, name)).not.toContainText("Follows the brand");

    const priceOf = async () =>
      (await listingOf(page.request, name))?.offer?.price;

    for (const { price, saved } of [
      { price: "130", saved: "130.00" },
      { price: "", saved: null },
    ]) {
      const dialog = await openRowDialog(page, name, "Edit listing");
      await dialog
        .getByRole("textbox", { name: "Price (optional)", exact: true })
        .fill(price);
      await confirmDialog(page, "Edit listing");
      await expect.poll(priceOf).toBe(saved);
    }
    await expect(rowOf(page, name)).toContainText("Follows the brand");
  });

  test("sends an item to a kitchen station and limits when it is sold", async ({
    catalog: { itemId, name },
    page,
    platformAdmin,
  }) => {
    test.slow();

    // 有兩個工作站以上才需要指定
    const stations: KitchenStation[] = [];
    for (const station of ["bar", "grill"]) {
      const created = await platformAdmin.post(
        `${STORE_URL}/kitchen-stations`,
        {
          data: { name: `${name} ${station}` },
        },
      );
      expect(created.ok(), await created.text()).toBe(true);
      stations.push((await created.json()) as KitchenStation);
    }
    const menuItemId = await listItem(platformAdmin, itemId);

    await page.goto(listingsPath(name));
    const dialog = await openRowDialog(page, name, "Edit listing");
    await choose(page, dialog, "Kitchen station (optional)", `${name} grill`);
    const hours = dialog.getByRole("group", { name: "Available hours" });
    for (const day of ["Mo", "Tu"])
      await hours.getByRole("button", { exact: true, name: day }).click();
    const times = hours.getByRole("spinbutton", { name: "Hours" });
    await times.nth(0).click();
    await page.keyboard.type("0900");
    await times.nth(1).click();
    await page.keyboard.type("1100");
    await confirmDialog(page, "Edit listing");

    expect(
      await getJson<MenuItem>(
        page.request,
        `${API_URL}/api/menu-items/${menuItemId}`,
      ),
    ).toMatchObject({
      kitchenStationId: stations[1].id,
      offer: { availableHours: "Mo-Tu 09:00-11:00" },
    });

    for (const { id } of stations) {
      const deleted = await platformAdmin.delete(
        `${STORE_URL}/kitchen-stations/${id}`,
      );
      expect(deleted.ok(), await deleted.text()).toBe(true);
    }
  });

  test("sets a modifier's price, modes and limits", async ({
    catalog: { itemId, modifierId, name },
    page,
    platformAdmin,
  }) => {
    await listItem(platformAdmin, itemId);
    await page.goto("/en/menus/modifiers?organization=e2e-store");
    const dialog = await openRowDialog(page, name, "Edit modifier");
    await dialog.getByRole("textbox", { name: "Price adjustment" }).fill("15");
    await dialog.getByRole("checkbox", { name: "Dine-in" }).uncheck();
    await dialog.getByRole("textbox", { name: "Daily limit" }).fill("10");
    await dialog.getByRole("textbox", { name: "Purchase limit" }).fill("2");
    await confirmDialog(page, "Edit modifier");

    const { data } = await getJson<{ data: StoreCatalogModifier[] }>(
      page.request,
      `${STORE_URL}/catalog/modifiers`,
    );
    const saved = data.find(({ id }) => id === modifierId)?.settings;
    expect(saved).toMatchObject({
      dailyLimit: 10,
      eligibleQuantity: { maxValue: 2 },
      priceAdjustment: "15.00",
    });
    expect(saved?.availableModes).not.toContain("dineIn");
  });

  test("hides a section from the store's order menu", async ({
    catalog: { itemId, name, sectionId },
    page,
    platformAdmin,
    request,
  }) => {
    await listItem(platformAdmin, itemId);
    const { id: organizationId } = await getJson<{ id: string }>(
      request,
      STORE_URL,
    );
    const isOnMenu = async () => {
      const { sections } = await getJson<{ sections: { name: string }[] }>(
        request,
        `${API_URL}/api/organizations/${organizationId}/order-menu?lang=en`,
      );

      return sections.some((section) => section.name === name);
    };
    await expect.poll(isOnMenu).toBe(true);

    await page.goto("/en/menus/sections?organization=e2e-store");
    await expect(rowOf(page, name)).toContainText("Shown");
    const dialog = await openRowDialog(page, name, "Edit section");
    await dialog
      .getByRole("switch", { name: "Hide on this store's order menu" })
      .check();
    await confirmDialog(page, "Edit section");

    await expect(rowOf(page, name)).toContainText("Hidden");
    await expect.poll(isOnMenu).toBe(false);
    const { data } = await getJson<{ data: StoreCatalogSection[] }>(
      page.request,
      `${STORE_URL}/catalog/sections`,
    );
    expect(data.find(({ id }) => id === sectionId)?.settings.hidden).toBe(true);
  });

  test("adds the store's own rules after the brand's, then writes its own guidelines", async ({
    isMobile,
    page,
  }) => {
    test.skip(isMobile, "門市只有一份菜單，兩個 project 同時改會互蓋");

    const title = "Edit dining guidelines";
    const extra = `E2E ${crypto.randomUUID().slice(0, 8)}`;
    await page.goto("/en/menus/listings?organization=e2e-store");
    await page
      .getByRole("button", { name: /Uses the brand's|This store's own/ })
      .click();
    const adding = await openDialog(page, title);
    await adding
      .getByRole("radio", { name: "The brand's (recommended)" })
      .check();
    await fillLocalizedText(adding, "Extra rules for this store", extra);
    await confirmDialog(page, title);

    await expect(
      page.getByText(new RegExp(`No smoking indoors[^]*${extra}`)),
    ).toBeVisible();

    const own = `E2E ${crypto.randomUUID().slice(0, 8)}`;
    const writing = await openDialog(page, title);
    await writing.getByRole("radio", { name: "This store's own" }).check();
    await fillLocalizedText(writing, "Key rules", own);
    await confirmDialog(page, title);

    await expect(page.getByText(own, { exact: true })).toBeVisible();

    await openDialog(page, title);
    await writing
      .getByRole("radio", { name: "The brand's (recommended)" })
      .check();
    await confirmDialog(page, title);
    await expect(page.getByText("Uses the brand's")).toBeVisible();
  });
});

test.describe("as a store member", () => {
  test.use({ storageState: storageStateOf("MEMBER") });

  test("marks an item as sold out and brings it back", async ({
    catalog: { itemId, name },
    page,
    platformAdmin,
  }) => {
    await listItem(platformAdmin, itemId);
    await page.goto(listingsPath(name));

    // 列表上直接切換，不用開編輯視窗
    const serving = rowOf(page, name).getByRole("switch", {
      name: `Serve ${name}`,
    });
    await expect(async () => {
      if (await serving.isChecked()) await serving.click({ timeout: 1_000 });
      await expect(serving).not.toBeChecked({ timeout: 2_000 });
    }).toPass();
    await expect(rowOf(page, name)).toContainText("Sold out");
    await serving.click();
    await expect(page.getByText(`${name} is now In stock`)).toBeVisible();
    await expect(serving).toBeChecked();

    // 表格更新中點開關時，Playwright 會把表格往右捲，最左邊的操作欄就不會畫出來
    await page.goto(listingsPath(name));
    const soldOut = await openRowDialog(page, name, "Edit listing");
    await expect(
      soldOut.getByRole("textbox", { name: "Price (optional)", exact: true }),
    ).toBeDisabled();
    await choose(page, soldOut, "Availability", "Sold out");
    await confirmDialog(page, "Edit listing");
    await expect(rowOf(page, name)).toContainText("Sold out");

    const restocked = await openRowDialog(page, name, "Edit listing");
    await choose(page, restocked, "Availability", "In stock");
    await restocked
      .getByRole("textbox", { name: "Inventory quantity" })
      .fill("5");
    await confirmDialog(page, "Edit listing");
    await expect(rowOf(page, name)).toContainText("In stock");
    expect((await listingOf(page.request, name))?.offer).toMatchObject({
      availability: "InStock",
      inventoryLevel: { value: 5 },
      price: "100.00",
    });

    const emptied = await openRowDialog(page, name, "Edit listing");
    await emptied
      .getByRole("textbox", { name: "Inventory quantity" })
      .fill("0");
    await confirmDialog(page, "Edit listing");
    await expect(rowOf(page, name)).toContainText("Sold out");

    const needsQuantity = "None are left. Enter the new remaining quantity";
    await page.goto(listingsPath(name));
    await expect(serving).toBeEnabled();
    await expect(async () => {
      await serving.click({ timeout: 1_000 });
      await expect(page.getByText(needsQuantity).first()).toBeVisible({
        timeout: 2_000,
      });
    }).toPass();
    await expect(serving).not.toBeChecked();

    await page.goto(listingsPath(name));
    const refilled = await openRowDialog(page, name, "Edit listing");
    await choose(page, refilled, "Availability", "In stock");
    await refilled.getByRole("button", { name: "Confirm" }).click();
    await expect(refilled.getByText(needsQuantity)).toBeVisible();
    await refilled
      .getByRole("textbox", { name: "Inventory quantity" })
      .fill("4");
    await confirmDialog(page, "Edit listing");
    await expect(rowOf(page, name)).toContainText("In stock");
  });

  test("marks a modifier as sold out and brings it back", async ({
    catalog: { itemId, name },
    page,
    platformAdmin,
  }) => {
    await listItem(platformAdmin, itemId);
    await page.goto("/en/menus/modifiers?organization=e2e-store");

    const soldOut = await openRowDialog(page, name, "Edit modifier");
    await expect(
      soldOut.getByRole("textbox", { name: "Price adjustment" }),
    ).toBeDisabled();
    await choose(page, soldOut, "Availability", "Sold out");
    await confirmDialog(page, "Edit modifier");
    await expect(rowOf(page, name)).toContainText("Sold out");

    const restocked = await openRowDialog(page, name, "Edit modifier");
    await choose(page, restocked, "Availability", "In stock");
    await restocked
      .getByRole("textbox", { name: "Inventory quantity" })
      .fill("3");
    await confirmDialog(page, "Edit modifier");
    await expect(rowOf(page, name)).toContainText("In stock");
  });
});

test.describe("as a platform admin", () => {
  test.use({ storageState: storageStateOf("PLATFORM_ADMIN") });

  test("sets an item's brand price", async ({
    catalog: { itemId, name, sectionId },
    page,
  }) => {
    await page.goto(`/en/catalog/sections/${sectionId}`);
    const dialog = await openRowDialog(page, name, "Edit item");
    await dialog.getByRole("textbox", { name: "Suggested price" }).fill("150");
    await confirmDialog(page, "Edit item");

    const saved = await getJson<CatalogItem>(
      page.request,
      `${API_URL}/api/catalog/items/${itemId}`,
    );
    expect(saved).toMatchObject({
      suggestedPrice: "150.00",
    });
  });

  test("sets a modifier's brand price adjustment", async ({
    catalog: { modifierGroupId, modifierId, name },
    page,
  }) => {
    await page.goto(`/en/catalog/modifier-groups/${modifierGroupId}`);
    const dialog = await openRowDialog(page, name, "Edit modifier");
    await dialog
      .getByRole("textbox", { name: "Suggested price adjustment" })
      .fill("20");
    await confirmDialog(page, "Edit modifier");

    expect(
      await getJson<CatalogModifier>(
        page.request,
        `${API_URL}/api/catalog/modifiers/${modifierId}`,
      ),
    ).toMatchObject({ priceAdjustment: "20.00" });
  });
});
