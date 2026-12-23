import { type Locator, type Page, expect } from "@playwright/test";

const LANGUAGE_TABS = [
  "Traditional Chinese",
  "English",
  "Japanese",
  "Korean",
  "Simplified Chinese",
];

// 名稱是必填的多語系欄位，五個語系分頁都要填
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

export const confirmDialog = async (page: Page, title: string) => {
  const dialog = page.getByRole("dialog", { name: title });
  await dialog.getByRole("button", { name: "Confirm" }).click();
  await expect(dialog).toBeHidden();
};
