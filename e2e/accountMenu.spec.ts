import { type Page, expect, test } from "@playwright/test";

import { storageStateOf } from "./auth";

test.use({ storageState: storageStateOf("OWNER") });

const openMenu = async (page: Page, name: string) => {
  const menu = page.getByRole("menu");
  // 水合完成前的點擊不會有反應，所以重試到選單出現為止
  await expect(async () => {
    if (!(await menu.isVisible()))
      await page
        .getByRole("banner")
        .getByRole("button", { exact: true, name })
        .click({ timeout: 1_000 });
    await expect(menu).toBeVisible({ timeout: 1_000 });
  }).toPass();

  return menu;
};

test("keeps the account menu open when a heading is clicked and closes it on an item", async ({
  page,
}) => {
  await page.goto("/en/dashboard");
  const menu = await openMenu(page, "Member");

  for (const heading of ["Member", "Account", "Other accounts", /@/])
    await menu.getByText(heading, { exact: true }).first().click();
  await menu.getByRole("separator").first().click({ force: true });
  // 選單關閉有動畫，等一下才看得出有沒有被關掉
  await page.waitForTimeout(500);
  await expect(menu).toBeVisible();
  await expect(
    menu.getByRole("menuitem", { name: "Add account" }),
  ).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();

  await openMenu(page, "Member");
  await page.keyboard.press("End");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  await expect(menu).toBeHidden();
  await expect(page.getByRole("dialog", { name: "Sign out" })).toBeVisible();
});

test("closes the language menu once a language is chosen", async ({ page }) => {
  await page.goto("/en/dashboard");
  const menu = await openMenu(page, "Change Language");

  await menu.click({ position: { x: 20, y: 3 } });
  await page.waitForTimeout(500);
  await expect(menu).toBeVisible();

  await menu.getByRole("menuitem", { name: "English" }).click();
  await expect(menu).toBeHidden();
});
