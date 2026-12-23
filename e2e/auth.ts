import { type Page, expect } from "@playwright/test";
import { createHash, createHmac } from "node:crypto";

export const ROLES = ["PLATFORM_ADMIN", "OWNER", "ADMIN", "MEMBER"] as const;

export type Role = (typeof ROLES)[number] | "CUSTOMER";

export const storageStateOf = (role: Role) =>
  `playwright/.auth/${role.toLowerCase()}.json`;

const credentialsOf = (role: Role) => {
  const email = process.env[`E2E_${role}_EMAIL`];
  const password = process.env[`E2E_${role}_PASSWORD`];
  if (!email || !password)
    throw new Error(`Missing E2E_${role}_EMAIL or E2E_${role}_PASSWORD`);

  return { email, password };
};

// 與 biru-api scripts/seed-e2e.ts 由密碼推導的方式一致
const totpSecretOf = (password: string) =>
  createHash("sha256")
    .update(`biru-e2e-totp:${password}`)
    .digest("hex")
    .slice(0, 32);

// https://datatracker.ietf.org/doc/html/rfc6238
export const totpOf = (secret: Buffer | string) => {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const hmac = createHmac("sha1", secret).update(counter).digest();
  const offset = hmac[hmac.length - 1] & 0xf;

  return String((hmac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(
    6,
    "0",
  );
};

// 沒有 client IP 時 better-auth 的登入與兩步驟驗證限流是全平台共用一桶，被擋就等它說的秒數再送
export const submitUntilNotThrottled = async (
  page: Page,
  path: string,
  button: string,
  fill: () => Promise<void> = async () => {},
) => {
  for (;;) {
    await fill();
    const [response] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "POST" &&
          response.url().endsWith(path),
      ),
      page.getByRole("button", { name: button, exact: true }).click(),
    ]);
    if (response.status() !== 429) return response;

    const retryAfter = Number(response.headers()["x-retry-after"]) || 10;
    await page.waitForTimeout(retryAfter * 1000);
  }
};

// 回傳是否要再做兩步驟驗證
export const submitPassword = async (
  page: Page,
  { email, password }: { email: string; password: string },
) => {
  await page.goto("/en/auth/sign-in");
  const response = await submitUntilNotThrottled(
    page,
    "/api/auth/sign-in/email",
    "Sign in",
    async () => {
      await page.getByLabel("Email").fill(email);
      await page.getByRole("textbox", { name: "Password" }).fill(password);
    },
  );
  expect(response.ok()).toBe(true);
  if (!(await response.json()).twoFactorRedirect) return false;

  await page.waitForURL(/\/en\/auth\/two-factor/);

  return true;
};

export const submitTotp = async (page: Page, secret: Buffer | string) => {
  const response = await submitUntilNotThrottled(
    page,
    "/api/auth/two-factor/verify-totp",
    "Verify",
    () => page.getByLabel("Verification code").fill(totpOf(secret)),
  );
  expect(response.ok()).toBe(true);
};

export const signIn = async (page: Page, role: Role) => {
  const credentials = credentialsOf(role);
  if (await submitPassword(page, credentials))
    await submitTotp(page, totpSecretOf(credentials.password));
};
