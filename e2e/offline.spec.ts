import { expect, test } from "@playwright/test";

import {
  networkErrorMessages,
  serverErrorMessages,
  tooManyRequestsMessages,
} from "../constants/errors";
import auth from "../messages/zh-TW/auth.json";

import { storageStateOf } from "./auth";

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

test("translates the rate limit message", async ({ page }) => {
  await page.route("**/api/auth/sign-in/social", (route) =>
    route.fulfill({
      json: { message: "Too many requests. Please try again later." },
      status: 429,
    }),
  );
  await page.goto("/zh-TW/auth/sign-in");

  const googleButton = page.getByRole("button", { name: auth.google.signIn });
  await expect(async () => {
    await googleButton.click({ timeout: 1_000 });
    await expect(
      page.getByText(tooManyRequestsMessages["zh-TW"]).first(),
    ).toBeVisible({ timeout: 1_000 });
  }).toPass();
});

test("says to try again later when the server fails without a message", async ({
  page,
}) => {
  await page.route("**/api/auth/sign-in/social", (route) =>
    route.fulfill({ status: 500 }),
  );
  await page.goto("/zh-TW/auth/sign-in");

  const googleButton = page.getByRole("button", { name: auth.google.signIn });
  await expect(async () => {
    await googleButton.click({ timeout: 1_000 });
    await expect(
      page.getByText(serverErrorMessages["zh-TW"]).first(),
    ).toBeVisible({ timeout: 1_000 });
  }).toPass();
});

test.describe("signed in", () => {
  test.use({ storageState: storageStateOf("OWNER") });

  test("translates the error when an api request cannot connect", async ({
    page,
  }) => {
    await page.route("**/api/organizations/*/business-day", (route) =>
      route.abort(),
    );
    await page.goto("/zh-TW/organizations/e2e-store/location");

    await expect(
      page.getByText(networkErrorMessages["zh-TW"]).first(),
    ).toBeVisible();
  });
});
