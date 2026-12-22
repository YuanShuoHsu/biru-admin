import { type Locator, type Page, expect, test } from "@playwright/test";

import { storageStateOf } from "./auth";

// 菜單內容已搬到品牌商品目錄（biru-api #1004 起舊的菜單寫入端點回 410），目錄只有平台管理員能維護
test.use({ storageState: storageStateOf("PLATFORM_ADMIN") });

const LANGUAGE_TABS = [
  "Traditional Chinese",
  "English",
  "Japanese",
  "Korean",
  "Simplified Chinese",
];

// 名稱是必填的多語系欄位，五個語系分頁都要填
const fillLocalizedText = async (
  dialog: Locator,
  label: string,
  text: string,
) => {
  for (const tab of LANGUAGE_TABS) {
    await dialog.getByRole("tab", { name: tab }).click();
    await dialog.getByRole("textbox", { name: label }).fill(text);
  }
};

const rowOf = (page: Page, name: string) =>
  page.getByRole("row").filter({
    has: page.getByRole("gridcell", { name, exact: true }),
  });

const confirmDialog = async (page: Page, title: string) => {
  const dialog = page.getByRole("dialog", { name: title });
  await dialog.getByRole("button", { name: "Confirm" }).click();
  await expect(dialog).toBeHidden();
};

// 依名稱新增、改名、刪除一列；回傳前清單裡已不見這一列
const addRenameDelete = async (
  page: Page,
  {
    fieldLabel,
    name,
    noun,
  }: { fieldLabel: string; name: string; noun: string },
) => {
  const renamed = `${name} renamed`;

  await page.getByRole("button", { name: `Add ${noun}`, exact: true }).click();
  await fillLocalizedText(
    page.getByRole("dialog", { name: `Add ${noun}` }),
    fieldLabel,
    name,
  );
  await confirmDialog(page, `Add ${noun}`);
  await expect(rowOf(page, name)).toBeVisible();

  await rowOf(page, name)
    .getByRole("button", { name: `Edit ${noun}`, exact: true })
    .click();
  await fillLocalizedText(
    page.getByRole("dialog", { name: `Edit ${noun}` }),
    fieldLabel,
    renamed,
  );
  await confirmDialog(page, `Edit ${noun}`);
  await expect(rowOf(page, renamed)).toBeVisible();

  await rowOf(page, renamed)
    .getByRole("button", { name: `Delete ${noun}`, exact: true })
    .click();
  await confirmDialog(page, `Delete ${noun}`);
  await expect(rowOf(page, renamed)).toHaveCount(0);
};

// 建立一個上層列並進入它的子清單，子清單測完後再回上層刪掉它，不依賴種子資料
const withParentRow = async (
  page: Page,
  {
    fieldLabel,
    listPath,
    name,
    noun,
    view,
  }: {
    fieldLabel: string;
    listPath: string;
    name: string;
    noun: string;
    view: string;
  },
  body: () => Promise<void>,
) => {
  await page.goto(listPath);
  await page.getByRole("button", { name: `Add ${noun}`, exact: true }).click();
  await fillLocalizedText(
    page.getByRole("dialog", { name: `Add ${noun}` }),
    fieldLabel,
    name,
  );
  await confirmDialog(page, `Add ${noun}`);

  await rowOf(page, name).getByRole("link", { name: view }).click();
  await body();

  await page.goto(listPath);
  await rowOf(page, name)
    .getByRole("button", { name: `Delete ${noun}`, exact: true })
    .click();
  await confirmDialog(page, `Delete ${noun}`);
  await expect(rowOf(page, name)).toHaveCount(0);
};

test("adds, renames and deletes a catalog item", async ({ page }, testInfo) => {
  test.slow();

  const suffix = `${testInfo.project.name} ${testInfo.retry}`;

  await withParentRow(
    page,
    {
      fieldLabel: "Section name",
      listPath: "/en/catalog/sections",
      name: `E2E section ${suffix}`,
      noun: "section",
      view: "View items",
    },
    () =>
      addRenameDelete(page, {
        fieldLabel: "Item name",
        name: `E2E item ${suffix}`,
        noun: "item",
      }),
  );
});

test("adds, renames and deletes a catalog modifier", async ({
  page,
}, testInfo) => {
  test.slow();

  const suffix = `${testInfo.project.name} ${testInfo.retry}`;

  await withParentRow(
    page,
    {
      fieldLabel: "Group name",
      listPath: "/en/catalog/modifier-groups",
      name: `E2E modifier group ${suffix}`,
      noun: "modifier group",
      view: "View modifiers",
    },
    () =>
      addRenameDelete(page, {
        fieldLabel: "Modifier name",
        name: `E2E modifier ${suffix}`,
        noun: "modifier",
      }),
  );
});

test("lists a catalog item in a store and takes it off again", async ({
  browser,
  page,
}, testInfo) => {
  test.slow();

  const suffix = `${testInfo.project.name} ${testInfo.retry}`;
  const name = `E2E listing ${suffix}`;

  await withParentRow(
    page,
    {
      fieldLabel: "Section name",
      listPath: "/en/catalog/sections",
      name: `E2E listing section ${suffix}`,
      noun: "section",
      view: "View items",
    },
    async () => {
      await page.getByRole("button", { name: "Add item", exact: true }).click();
      await fillLocalizedText(
        page.getByRole("dialog", { name: "Add item" }),
        "Item name",
        name,
      );
      await confirmDialog(page, "Add item");
      await expect(rowOf(page, name)).toBeVisible();

      const ownerContext = await browser.newContext({
        storageState: storageStateOf("OWNER"),
      });
      const ownerPage = await ownerContext.newPage();
      await ownerPage.goto(
        `/en/menus/listings?${new URLSearchParams({ organization: "e2e-store", quickFilterValue: name })}`,
      );
      const row = rowOf(ownerPage, name);

      await row.getByRole("button", { name: "List item" }).click();
      await confirmDialog(ownerPage, "List item");
      await expect(row).toContainText("Follows the brand");

      await row.getByRole("button", { name: "Edit listing" }).click();
      await ownerPage
        .getByRole("dialog", { name: "Edit listing" })
        .getByRole("combobox", { name: "Availability" })
        .click();
      await ownerPage.getByRole("option", { name: "Discontinued" }).click();
      await confirmDialog(ownerPage, "Edit listing");
      await expect(row).toContainText("Not listed");
      await ownerContext.close();

      await rowOf(page, name)
        .getByRole("button", { name: "Delete item", exact: true })
        .click();
      await confirmDialog(page, "Delete item");
      await expect(rowOf(page, name)).toHaveCount(0);
    },
  );
});
