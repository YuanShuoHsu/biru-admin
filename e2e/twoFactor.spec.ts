import { type Page, expect, test } from "@playwright/test";

import auth from "../messages/zh-TW/auth.json";

const { twoFactor } = auth;

const failVerification = (page: Page, method: string, code: string) =>
  page.route(`**/api/auth/two-factor/verify-${method}`, (route) =>
    route.fulfill({ json: { code, message: code }, status: 401 }),
  );

const submitCode = async (page: Page, message: string) => {
  // 水合完成前填的字會被清掉
  await expect(async () => {
    await page
      .getByRole("textbox", { name: twoFactor.code.label })
      .fill("123456", { timeout: 1_000 });
    await page
      .getByRole("button", { name: twoFactor.verify, exact: true })
      .click({ timeout: 1_000 });
    await expect(page.getByText(message)).toBeVisible({ timeout: 2_000 });
  }).toPass();
};

for (const { code, message } of [
  { code: "INVALID_TWO_FACTOR_COOKIE", message: "INVALID_TWO_FACTOR_COOKIE" },
  {
    code: "TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE",
    message: twoFactor.tooManyAttempts,
  },
])
  test(`returns to the sign-in page after ${code}`, async ({ page }) => {
    await failVerification(page, "totp", code);
    await page.goto("/zh-TW/auth/two-factor?redirectTo=/orders");

    await submitCode(page, message);

    await expect(page).toHaveURL(
      /\/zh-TW\/auth\/sign-in\?redirectTo=(\/|%2F)orders$/,
    );
  });

test("stays on the page when an emailed code runs out of attempts", async ({
  page,
}) => {
  await failVerification(page, "otp", "TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE");
  await page.goto("/zh-TW/auth/two-factor?methods=otp");

  await submitCode(page, "TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE");

  await expect(
    page.getByRole("button", { name: twoFactor.otp.actions }),
  ).toBeVisible();
});
