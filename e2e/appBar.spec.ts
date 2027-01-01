import { expect, test } from "@playwright/test";

import appBar from "../messages/en/appBar.json";

import { storageStateOf } from "./auth";

test.use({
  storageState: storageStateOf("OWNER"),
  viewport: { height: 480, width: 800 },
});

test("hides the header while scrolling down and returns to the top", async ({
  page,
}) => {
  await page.goto("/en/dashboard/today");
  await page.waitForURL(/[?&]organization=/);

  const header = page.getByRole("banner");
  const backToTop = page.getByRole("button", { name: appBar.scrollToTop });
  await expect(header).toBeInViewport();
  await expect
    .poll(() => page.evaluate(() => document.body.scrollHeight))
    .toBeGreaterThan(800);

  await page.mouse.move(400, 300);
  await page.mouse.wheel(0, 300);
  await expect(header).not.toBeInViewport();

  await page.mouse.wheel(0, -50);
  await expect(header).toBeInViewport({ ratio: 1 });

  await backToTop.click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await expect(header).toBeInViewport({ ratio: 1 });
});
