import { expect, test } from "@playwright/test";

import { networkErrorMessages } from "../constants/errors";

test("lets staff retry when the connection drops", async ({ page }) => {
  const signInUrl = "**/api/auth/sign-in/social";
  await page.route(signInUrl, (route) => route.abort());
  await page.goto("/en/auth/sign-in");

  const googleButton = page.getByRole("button", {
    name: "Sign in with Google",
  });
  const networkError = page.getByText(networkErrorMessages.en).first();
  // 水合完成前的點擊不會有反應，所以重試到畫面出現為止
  await expect(async () => {
    await googleButton.click({ timeout: 1_000 });
    await expect(networkError).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await expect(googleButton).toBeEnabled();

  await Promise.all([page.waitForRequest(signInUrl), googleButton.click()]);
});
