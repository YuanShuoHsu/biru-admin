import { readFileSync } from "node:fs";

import { type BrowserContext, type Page, expect, test } from "@playwright/test";

import appBar from "../messages/zh-TW/appBar.json";
import dialog from "../messages/zh-TW/dialog.json";

import { storageStateOf } from "./auth";

test.use({
  storageState: storageStateOf("OWNER"),
  userAgent:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 26_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Mobile/15E148 Safari/604.1",
  viewport: { height: 759, width: 393 },
});

const swipeHint = (page: Page) =>
  page.getByRole("status").filter({ hasText: appBar.swipeBack.title });

const readCookies = (role: "ADMIN") =>
  (
    JSON.parse(readFileSync(storageStateOf(role), "utf8")) as Awaited<
      ReturnType<BrowserContext["storageState"]>
    >
  ).cookies;

const openDashboard = async (page: Page) => {
  await page.goto("/zh-TW/bulletin/announcements");
  await page.goto("/zh-TW/dashboard/today");
};

test.beforeEach(({ page }) =>
  // Playwright 與 CDP 都不能模擬 display-mode
  page.addInitScript(() => {
    // 有推播金鑰時會先顯示開啟通知的提示，滑動提示要等它關掉
    Reflect.deleteProperty(window, "PushManager");
    const matchMedia = window.matchMedia.bind(window);
    window.matchMedia = (media) =>
      matchMedia(media === "(display-mode: standalone)" ? "all" : media);
  }),
);

test("explains the swipe once to each staff member on a shared device", async ({
  page,
}) => {
  await openDashboard(page);
  await swipeHint(page).getByRole("button", { name: dialog.close }).click();
  await expect(swipeHint(page)).toHaveCount(0);

  await page.reload();
  await page.waitForTimeout(2_000);
  await expect(swipeHint(page)).toHaveCount(0);

  await page.context().clearCookies();
  await page.context().addCookies(readCookies("ADMIN"));
  await openDashboard(page);
  await expect(swipeHint(page)).toBeVisible();
});
