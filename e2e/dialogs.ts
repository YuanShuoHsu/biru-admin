import { type Locator, type Page, expect } from "@playwright/test";

export const LANGUAGE_TABS = [
  "Traditional Chinese",
  "English",
  "Japanese",
  "Korean",
  "Simplified Chinese",
];

// 必填的多語系欄位，五個語系分頁都要填
export const fillLocalizedText = async (
  dialog: Locator,
  label: string,
  text: string,
) => {
  for (const tab of LANGUAGE_TABS) {
    await dialog.getByRole("tab", { name: tab }).click();
    await dialog.getByRole("textbox", { name: label }).fill(text);
  }
};

export const rowOf = (page: Page, name: string) =>
  page.getByRole("row").filter({
    has: page.getByRole("gridcell", { name, exact: true }),
  });

export const confirmDialog = async (
  page: Page,
  title: string,
  confirm = "Confirm",
) => {
  const dialog = page.getByRole("dialog", { name: title });
  await dialog.getByRole("button", { name: confirm }).click();
  await expect(dialog).toBeHidden();
};

export const openRowDialog = async (
  page: Page,
  name: string,
  title: string,
) => {
  await rowOf(page, name).getByRole("button", { name: title }).click();
  const dialog = page.getByRole("dialog", { name: title });
  await expect(dialog).toBeVisible();

  return dialog;
};

export const fillDate = async (
  page: Page,
  dialog: Locator,
  label: string,
  digits: string,
) => {
  const month = dialog
    .getByRole("group", { name: label })
    .getByRole("spinbutton", { name: "Month" });
  await month.click();
  // 原本的日期是 29 到 31 日時，先打進較短的月份會變成不存在的日期而被清空，所以先清掉
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("Delete");
  // 全選時沒有個別欄位可以點，先離開全選
  await page.keyboard.press("ArrowLeft");
  await month.click();
  await page.keyboard.type(digits);
};

// 剛開頁時按鈕可能還沒接上事件，沒打開就再按一次
export const openDialog = async (
  page: Page,
  button: string,
  title: RegExp | string = button,
) => {
  const dialog = page.getByRole("dialog", { name: title });
  await expect(async () => {
    if (!(await dialog.isVisible()))
      await page
        .getByRole("button", { name: button, exact: true })
        .click({ timeout: 1_000 });
    await expect(dialog).toBeVisible({ timeout: 1_000 });
  }).toPass();

  return dialog;
};

export const fillTime = async (
  page: Page,
  dialog: Locator,
  label: string,
  digits: string,
) => {
  await dialog
    .getByRole("group", { name: label })
    .getByRole("spinbutton", { name: "Hours" })
    .click();
  await page.keyboard.type(digits);
};

// 列上的圖示按鈕；停用時提示文字在外層，按鈕本身沒有名稱
export const openFromRow = async (
  page: Page,
  row: Locator,
  action: string,
  title: RegExp | string = action,
) => {
  const dialog = page.getByRole("dialog", { name: title });
  await expect(async () => {
    if (!(await dialog.isVisible()))
      // Tooltip 包一層 span 時，span 和按鈕是同一個名稱
      await row
        .getByLabel(action, { exact: true })
        .or(row.getByRole("button", { name: action, exact: true }))
        .filter({ visible: true })
        .first()
        .click({ timeout: 1_000 });
    await expect(dialog).toBeVisible({ timeout: 1_000 });
  }).toPass();

  return dialog;
};
