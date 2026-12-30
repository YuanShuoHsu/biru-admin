import { expect, test } from "@playwright/test";

import { storageStateOf } from "./auth";
import { expectNoErrorScreen } from "./pages";

test.use({ storageState: storageStateOf("OWNER") });

test("shows the dashboard", async ({ page }) => {
  await page.goto("/en/dashboard");
  // 預設門市的 redirect 發生在串流中（HTTP 200 + meta refresh 與 client 端 replace），
  // 兩者競速時 waitForURL 會因被中斷的導覽拋 ERR_ABORTED，改用會重試的 toHaveURL
  await expect(page).toHaveURL(/organization=e2e-store/);

  await expect(page.getByRole("combobox", { name: "Store" })).toHaveText(
    "E2E Store",
  );
  await expect(
    page.getByRole("heading", { name: "Orders to Handle" }),
  ).toBeVisible();
  await expectNoErrorScreen(page);
});

test("lists stores with their address and opening status", async ({ page }) => {
  await page.goto("/en/orders/list?organization=e2e-store");
  await page.getByRole("combobox", { name: "Store", exact: true }).click();

  await expect(
    page.getByRole("option", {
      name: /E2E Store.*重慶南路一段 122 號.*Open now/,
    }),
  ).toBeVisible();
});

const PAGES = [
  { path: "/en/orders/board", tab: "Order Board" },
  { path: "/en/orders/list", tab: "Order List" },
  { path: "/en/menus/listings", tab: "Listings", text: "Latte" },
  { path: "/en/menus/modifiers", tab: "Modifiers" },
  { path: "/en/menus/sections", tab: "Sections", text: "Coffee" },
  {
    path: "/en/inventory/ingredients",
    tab: "Ingredient",
    text: "Espresso beans",
  },
  { path: "/en/inventory/takeaway-packaging", tab: "Takeaway packaging" },
  { path: "/en/attendance/schedule/calendar", tab: "Scheduling" },
];

for (const { path, tab, text } of PAGES) {
  test(`loads ${path}`, async ({ page }) => {
    await page.goto(path);

    await expect(
      page.getByRole("tab", { name: tab, exact: true }),
    ).toHaveAttribute("aria-selected", "true");
    if (text)
      await expect(
        page.getByRole("gridcell", { name: text }).first(),
      ).toBeVisible();
    await expectNoErrorScreen(page);
  });
}
