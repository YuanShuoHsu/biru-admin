import {
  type APIRequestContext,
  type PlaywrightWorkerArgs,
  expect,
} from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

import { storageStateOf, totpOf } from "./auth";

type PlaywrightLibrary = PlaywrightWorkerArgs["playwright"];

const API_URL = process.env.NEXT_PUBLIC_NEST_URL ?? "http://localhost:3001";
const ORIGIN = "http://localhost:3002";
const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

// 沒有 client IP 時 better-auth 的限流是全平台共用一桶，被擋就等它說的秒數再送
export const postAuth = async (
  request: APIRequestContext,
  path: string,
  data: object,
) => {
  for (;;) {
    const response = await request.post(`${API_URL}/api/auth/${path}`, {
      data,
      headers: { origin: ORIGIN },
    });
    if (response.status() !== 429) return response;

    const retryAfter = Number(response.headers()["x-retry-after"]) || 10;
    await sleep(retryAfter * 1000);
  }
};

const decodeEntities = (html: string) =>
  html
    .replaceAll("&quot;", '"')
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&");

// biru-api 設 MAIL_PREVIEW=true 時不寄信，把每封信寫成暫存資料夾裡的 HTML
// https://github.com/forwardemail/preview-email
export const readMail = async (email: string, pattern: RegExp) => {
  let found = "";
  await expect(async () => {
    const names = await readdir(tmpdir());
    for (const name of names.filter((name) => name.endsWith(".html"))) {
      const html = await readFile(join(tmpdir(), name), "utf8");
      if (!html.includes(email)) continue;
      // 信件放在 iframe 的 srcdoc，連結跳脫了兩層
      const match = decodeEntities(decodeEntities(html)).match(pattern);
      if (match) found = match[1];
    }
    expect(found).not.toBe("");
  }).toPass({ timeout: 15_000 });

  return found;
};

export const readMailCode = (email: string) =>
  readMail(email, />\s*(\d{6})\s*</);

// 信中的連結都開前台
export const readMailParam = async (
  email: string,
  page: string,
  param: string,
) => {
  const link = await readMail(
    email,
    new RegExp(`href="(https?://[^"]*/auth/${page}\\?[^"]*)"`),
  );

  return new URL(link).searchParams.get(param) ?? "";
};

// https://datatracker.ietf.org/doc/html/rfc4648#section-6
const secretOf = (totpURI: string) => {
  const secret = new URL(totpURI).searchParams.get("secret") ?? "";
  const bits = [...secret]
    .map((char) => BASE32.indexOf(char).toString(2).padStart(5, "0"))
    .join("");

  return Buffer.from(
    (bits.match(/.{8}/g) ?? []).map((byte) => parseInt(byte, 2)),
  );
};

// 已驗證信箱並登入的會員；用完要 dispose request
export const registerCustomer = async (
  playwright: PlaywrightLibrary,
  name = "E2E",
) => {
  const email = `e2e-${randomUUID()}@e2e.test`;
  const password = `Aa1-${randomUUID()}`;
  const request = await playwright.request.newContext({
    storageState: { cookies: [], origins: [] },
  });

  const signedUp = await postAuth(request, "sign-up/email", {
    email,
    emailSubscribed: false,
    firstName: name,
    lang: "en",
    lastName: "",
    name,
    password,
  });
  expect(signedUp.ok()).toBe(true);
  const verified = await request.get(`${API_URL}/api/auth/verify-email`, {
    params: { token: await readMailParam(email, "verify-email", "token") },
  });
  expect(verified.ok()).toBe(true);

  return { email, password, request };
};

// 已啟用兩步驟驗證，還沒加入任何門市的會員
export const registerMember = async (
  playwright: PlaywrightLibrary,
  name?: string,
) => {
  const { email, password, request } = await registerCustomer(playwright, name);

  const enabled = await postAuth(request, "two-factor/enable", { password });
  expect(enabled.ok()).toBe(true);
  const { backupCodes, totpURI } = (await enabled.json()) as {
    backupCodes: string[];
    totpURI: string;
  };
  const secret = secretOf(totpURI);
  const confirmed = await postAuth(request, "two-factor/verify-totp", {
    code: totpOf(secret),
  });
  expect(confirmed.ok()).toBe(true);

  const acceptInvitation = async () => {
    const accepted = await postAuth(request, "organization/accept-invitation", {
      invitationId: await readMailParam(email, "accept-invitation", "id"),
    });
    expect(accepted.ok()).toBe(true);
    await request.dispose();
  };

  return { acceptInvitation, backupCodes, email, password, request, secret };
};

// 後台只認用兩步驟驗證登入的 session，剛啟用時的那個不算
export const signInWithTotp = async (
  request: APIRequestContext,
  {
    email,
    password,
    secret,
  }: { email: string; password: string; secret: Buffer },
) => {
  const signedIn = await postAuth(request, "sign-in/email", {
    email,
    password,
  });
  expect(signedIn.ok()).toBe(true);
  const verified = await postAuth(request, "two-factor/verify-totp", {
    code: totpOf(secret),
  });
  expect(verified.ok()).toBe(true);
};

export const registerStaff = async (playwright: PlaywrightLibrary) => {
  const { acceptInvitation, backupCodes, email, password, secret } =
    await registerMember(playwright);

  const owner = await playwright.request.newContext({
    storageState: storageStateOf("OWNER"),
  });
  const organization = await owner.get(
    `${API_URL}/api/organizations/e2e-store`,
  );
  const { id } = (await organization.json()) as { id: string };
  const invited = await postAuth(owner, "organization/invite-member", {
    email,
    organizationId: id,
    role: "member",
  });
  expect(invited.ok()).toBe(true);
  await owner.dispose();
  await acceptInvitation();

  return { backupCodes, email, password, secret };
};

// 自己一個平台管理員；開門市後會變店主，不能用種子那位，別的測試靠它沒加入任何門市
export const registerPlatformAdmin = async (playwright: PlaywrightLibrary) => {
  const { email, password, request, secret } = await registerMember(playwright);
  const session = await request.get(`${API_URL}/api/auth/get-session`);
  const { user } = (await session.json()) as { user: { id: string } };

  const platformAdmin = await playwright.request.newContext({
    storageState: storageStateOf("PLATFORM_ADMIN"),
  });
  const promoted = await postAuth(platformAdmin, "admin/set-role", {
    role: "admin",
    userId: user.id,
  });
  expect(promoted.ok()).toBe(true);
  await platformAdmin.dispose();

  await signInWithTotp(request, { email, password, secret });

  return request;
};
