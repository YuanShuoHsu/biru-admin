import { type Page, expect, test } from "@playwright/test";

import auth from "../messages/zh-TW/auth.json";

const { twoFactor } = auth;

const failVerification = (page: Page, method: string, code: string) =>
  page.route(`**/api/auth/two-factor/verify-${method}`, (route) =>
    route.fulfill({ json: { code, message: code }, status: 401 }),
  );

const submitCode = async (
  page: Page,
  method: "backup-code" | "otp" | "totp",
) => {
  const backupCode = page.getByRole("textbox", {
    name: twoFactor.backupCode.label,
  });
  // 水合完成前送出會重新載入頁面，先等切換方式的按鈕按得下去
  await expect(async () => {
    if (!(await backupCode.isVisible()))
      await page
        .getByRole("button", { name: twoFactor.backupCode.switch })
        .click({ timeout: 1_000 });
    await expect(backupCode).toBeVisible({ timeout: 1_000 });
  }).toPass();
  if (method === "backup-code") await backupCode.fill("e2e");
  else {
    await page.getByRole("button", { name: twoFactor[method].switch }).click();
    await page
      .getByRole("textbox", { name: twoFactor.code.label })
      .fill("123456");
  }
  await page
    .getByRole("button", { name: twoFactor.verify, exact: true })
    .click();
};

for (const { code, message, method } of [
  {
    code: "INVALID_TWO_FACTOR_COOKIE",
    message: "INVALID_TWO_FACTOR_COOKIE",
    method: "otp",
  },
  {
    code: "TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE",
    message: twoFactor.tooManyAttempts,
    method: "totp",
  },
  {
    code: "TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE",
    message: twoFactor.tooManyAttempts,
    method: "backup-code",
  },
] as const)
  test(`returns to the sign-in page after ${code} from ${method}`, async ({
    page,
  }) => {
    await failVerification(page, method, code);
    await page.goto("/zh-TW/auth/two-factor?redirectTo=/orders");

    await submitCode(page, method);

    await expect(page.getByText(message)).toBeVisible();
    await expect(page).toHaveURL(
      /\/zh-TW\/auth\/sign-in\?redirectTo=(\/|%2F)orders$/,
    );
  });

test("stays on the page when an emailed code runs out of attempts", async ({
  page,
}) => {
  await failVerification(page, "otp", "TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE");
  await page.goto("/zh-TW/auth/two-factor");

  await submitCode(page, "otp");

  await expect(
    page.getByText("TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE"),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: twoFactor.otp.actions }),
  ).toBeVisible();
});
