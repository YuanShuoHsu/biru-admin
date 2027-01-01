import { expect, test } from "@playwright/test";

import { storageStateOf } from "./auth";
import {
  expectNoErrorScreen,
  navLink,
  openDrawer,
  openNavGroup,
} from "./pages";

test.use({ storageState: storageStateOf("OWNER") });

test("shows the dashboard", async ({ page }) => {
  await page.goto("/en/dashboard");
  // 預設門市的 redirect 發生在串流中（HTTP 200 + meta refresh 與 client 端 replace），
  // 兩者競速時 waitForURL 會因被中斷的導覽拋 ERR_ABORTED，改用會重試的 toHaveURL
  await expect(page).toHaveURL(/organization=e2e-store/);

  await expect(page.getByRole("combobox", { name: "Store" })).toContainText(
    "E2E Store",
  );
  await expect(
    page.getByRole("heading", { name: "Orders to Handle" }),
  ).toBeVisible();
  const breadcrumb = page.getByRole("navigation", { name: "breadcrumb" });
  await expect(breadcrumb.getByRole("listitem")).toHaveText([
    "Dashboard",
    "Today's work",
  ]);

  await openDrawer(page);
  await openNavGroup(page, "Dashboard", "Business stats");
  await expect(navLink(page, "Today's work")).toBeVisible();
  await navLink(page, "Business stats").click();
  await expect(page).toHaveURL(/\/en\/dashboard\/stats\?/);
  await expect(breadcrumb.getByRole("listitem")).toHaveText([
    "Dashboard",
    "Business stats",
  ]);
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
  { path: "/en/menus/modifiers", tab: "Menu modifiers" },
  { path: "/en/menus/sections", tab: "Menu sections", text: "Coffee" },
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
