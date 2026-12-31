import { type Page, expect, test } from "@playwright/test";

import {
  postAuth,
  readMailCode,
  readMailParam,
  registerMember,
  registerStaff,
} from "./accounts";
import {
  storageStateOf,
  submitPassword,
  submitTotp,
  submitUntilNotThrottled,
} from "./auth";
import { API_URL } from "./catalogItems";
import { confirmDialog } from "./dialogs";
import { receivedSocketFrames } from "./pages";

const SIGNED_OUT = { cookies: [], origins: [] };

// 登入、註冊和重設密碼的限流要排隊等
test.describe.configure({ timeout: 180_000 });

const openAccountMenuItem = async (page: Page, name: RegExp | string) => {
  const item = page
    .getByRole("menuitem", { exact: typeof name === "string", name })
    .filter({ visible: true });
  await expect(async () => {
    if (!(await item.isVisible()))
      await page
        .getByRole("banner")
        .getByRole("button", { name: "Member", exact: true })
        .click({ timeout: 1_000 });
    await expect(item).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await item.click();
};

const expectOpensStore = async (page: Page) => {
  await expect(page).toHaveURL(/\/en\/dashboard/);
  await expect(page.getByRole("combobox", { name: "Store" })).toContainText(
    "E2E Store",
  );
};

test.describe("as the owner", () => {
  test.use({ storageState: storageStateOf("OWNER") });

  test("lists the storefront member pages in the account menu", async ({
    page,
  }) => {
    await page.goto("/en/dashboard");
    await expectOpensStore(page);

    const menu = page.getByRole("menu");
    // 選單打開後會蓋住頁首的按鈕，已經打開就不能再按
    await expect(async () => {
      if (!(await menu.isVisible()))
        await page
          .getByRole("banner")
          .getByRole("button", { name: "Member", exact: true })
          .click({ timeout: 1_000 });
      await expect(menu).toBeVisible({ timeout: 1_000 });
    }).toPass();

    for (const [name, path] of [
      ["Member barcode", "/en/auth/member-barcode"],
      ["Member tier", "/en/auth/member-tier"],
    ])
      await expect(
        menu.getByRole("menuitem", { exact: true, name }),
      ).toHaveAttribute("href", `http://localhost:3000${path}`);
  });

  test("opens the terms and privacy policy in the storefront", async ({
    request,
  }) => {
    for (const page of ["privacy", "terms"]) {
      const response = await request.get(`/en/company/${page}`, {
        maxRedirects: 0,
      });

      expect(response.headers().location).toBe(
        `http://localhost:3000/en/company/${page}`,
      );
    }
  });

  test("invites a member, who then opens the admin panel", async ({
    browser,
    page,
    playwright,
  }) => {
    const { acceptInvitation, ...member } = await registerMember(playwright);

    await page.goto("/en/organizations/e2e-store/members");
    const dialog = page.getByRole("dialog", { name: "Invite member" });
    await expect(async () => {
      if (!(await dialog.isVisible()))
        await page
          .getByRole("button", { name: "Invite member" })
          .click({ timeout: 1_000 });
      await expect(dialog).toBeVisible({ timeout: 1_000 });
    }).toPass();
    await dialog.getByRole("textbox", { name: "Email" }).fill(member.email);
    const role = page.getByRole("option", { name: "Member", exact: true });
    // 對話框還在展開時，按下去可能沒打開選單
    await expect(async () => {
      if (!(await role.isVisible()))
        await dialog
          .getByRole("combobox", { name: "Role" })
          .click({ timeout: 1_000 });
      await expect(role).toBeVisible({ timeout: 1_000 });
    }).toPass();
    await role.click();
    await dialog.getByRole("button", { name: "Confirm" }).click();
    await expect(
      page.getByText(`Invitation sent to ${member.email} successfully`),
    ).toBeVisible();

    const memberContext = await browser.newContext({
      storageState: SIGNED_OUT,
    });
    const memberPage = await memberContext.newPage();
    expect(await submitPassword(memberPage, member)).toBe(true);
    await submitTotp(memberPage, member.secret);
    await expect(
      memberPage.getByRole("link", { name: "Sign in with another account" }),
    ).toBeVisible();

    await acceptInvitation();
    await submitPassword(memberPage, member);
    await submitTotp(memberPage, member.secret);
    await expectOpensStore(memberPage);
    await memberContext.close();
  });
});

test.describe("as staff", () => {
  test.use({ storageState: SIGNED_OUT });

  test("resets a forgotten password", async ({ page, playwright, request }) => {
    const staff = await registerStaff(playwright);
    const newPassword = `${staff.password}-new`;

    await page.goto("/en/auth/forgot-password");
    const requested = await submitUntilNotThrottled(
      page,
      "/api/auth/request-password-reset",
      "Send password reset link",
      () => page.getByRole("textbox", { name: "Email" }).fill(staff.email),
    );
    expect(requested.ok()).toBe(true);
    await expect(
      page.getByText(
        `If ${staff.email} is registered, we'll send a reset link`,
      ),
    ).toBeVisible();

    const reset = await postAuth(request, "reset-password", {
      newPassword,
      token: await readMailParam(staff.email, "reset-password", "token"),
    });
    expect(reset.ok()).toBe(true);
    const rejected = await postAuth(request, "sign-in/email", {
      email: staff.email,
      password: staff.password,
    });
    expect(rejected.status()).toBe(401);

    await submitPassword(page, { email: staff.email, password: newPassword });
    await submitTotp(page, staff.secret);
    await expectOpensStore(page);
  });

  test("signs in with each backup code once", async ({ page, playwright }) => {
    const staff = await registerStaff(playwright);
    const signInWithBackupCode = async (code: string) => {
      await page.context().clearCookies();
      await submitPassword(page, staff);
      await page
        .getByRole("button", { name: "Use a backup code instead" })
        .click();

      return submitUntilNotThrottled(
        page,
        "/api/auth/two-factor/verify-backup-code",
        "Verify",
        () => page.getByRole("textbox", { name: "Backup code" }).fill(code),
      );
    };

    expect((await signInWithBackupCode(staff.backupCodes[0])).ok()).toBe(true);
    await expectOpensStore(page);
    const reused = await signInWithBackupCode(staff.backupCodes[0]);
    expect(reused.status()).toBe(401);
    await expect(page).toHaveURL(/\/en\/auth\/two-factor/);
  });

  test("asks for the second step when signed in without it", async ({
    page,
    playwright,
  }) => {
    const staff = await registerStaff(playwright);
    await postAuth(page.request, "sign-in/email", {
      email: staff.email,
      password: staff.password,
    });
    const sent = await postAuth(page.request, "two-factor/send-otp", {});
    expect(sent.ok()).toBe(true);
    const verified = await postAuth(page.request, "two-factor/verify-otp", {
      code: await readMailCode(staff.email),
      trustDevice: true,
    });
    expect(verified.ok()).toBe(true);

    const frames = receivedSocketFrames(page);
    // Google 登入的 session 也走同一條路，測試環境沒辦法真的用 Google 登入
    // 要整頁重新載入，只在 client 端換頁會停在空白畫面
    const twoFactorDocument = page.waitForRequest(
      (request) =>
        request.isNavigationRequest() &&
        request.url().includes("/en/auth/two-factor"),
    );
    await page.goto("/en/orders/board");
    await twoFactorDocument;
    await expect(page).toHaveURL(
      "/en/auth/two-factor?redirectTo=%2Forders%2Fboard",
    );
    await expect(page.getByLabel("Verification code")).toBeVisible();
    await expect(
      page.getByRole("checkbox", { name: "Trust this device" }),
    ).toHaveCount(0);
    await submitTotp(page, staff.secret);
    await expect(page).toHaveURL(/\/en\/orders\/board/);
    await expect
      .poll(() => frames.some((frame) => /43\/menus,\d+\[true\]/.test(frame)))
      .toBe(true);
    expect(frames.filter((frame) => frame.includes('"exception"'))).toEqual([]);

    const again = await postAuth(page.request, "sign-in/email", {
      email: staff.email,
      password: staff.password,
    });
    expect((await again.json()).twoFactorRedirect).toBe(true);
  });

  test("returns to the page asked for after signing in, then signs out", async ({
    page,
    playwright,
  }) => {
    const staff = await registerStaff(playwright);
    const frames = receivedSocketFrames(page);
    const connections = () =>
      frames.filter((frame) => frame.includes("40/menus,{")).length;
    await page.goto("/en/orders/board");
    await expect(page).toHaveURL(/redirectTo=%2Forders%2Fboard/);
    const submit = (password: string) =>
      submitUntilNotThrottled(
        page,
        "/api/auth/sign-in/email",
        "Sign in",
        async () => {
          await page.getByLabel("Email").fill(staff.email);
          await page.getByRole("textbox", { name: "Password" }).fill(password);
        },
      );
    expect((await submit(`${staff.password}-wrong`)).status()).toBe(401);
    expect((await submit(staff.password)).ok()).toBe(true);
    await page.waitForURL(/\/en\/auth\/two-factor/);
    await submitTotp(page, staff.secret);
    await expect(page).toHaveURL(/\/en\/orders\/board/);
    await expect
      .poll(() => frames.some((frame) => /43\/menus,\d+\[true\]/.test(frame)))
      .toBe(true);

    const connectionsBefore = connections();
    await openAccountMenuItem(page, "Sign out");
    await confirmDialog(page, "Sign out");
    const signedOut = page.getByText(`Signed out of ${staff.email}`);
    await expect(signedOut).toBeVisible();
    await expect(signedOut.locator("strong")).toHaveText(staff.email);
    await expect(page).toHaveURL(/\/en\/auth\/sign-in/);
    await expect(page.getByRole("textbox", { name: "Password" })).toHaveValue(
      "",
    );

    // 登出後會用未登入的身分重連，不能再加入門市
    await expect.poll(connections).toBeGreaterThan(connectionsBefore);
    expect((await submit(staff.password)).ok()).toBe(true);
    await page.waitForURL(/\/en\/auth\/two-factor/);
    await expect(page.getByLabel("Verification code")).toHaveValue("");
    expect(frames.filter((frame) => frame.includes('"exception"'))).toEqual([]);

    await page.goto("/en/dashboard");
    await expect(page).toHaveURL(/\/en\/auth\/sign-in/);
  });

  // 測試環境連不到 Google，停在它的登入頁，之後自己回到 biru-api
  test("explains a Google sign-in left open too long, then still opens the page asked for", async ({
    page,
    playwright,
  }) => {
    const googleUrl = /^https:\/\/accounts\.google\.com\//;
    await page.route(googleUrl, (route) =>
      route.fulfill({ body: "Google", contentType: "text/html" }),
    );
    const staff = await registerStaff(playwright);
    await page.goto("/en/orders/board");
    await expect(page).toHaveURL(/redirectTo=%2Forders%2Fboard/);

    // 水合完成前的點擊不會有反應；被限流時也重按到離開為止
    await expect(async () => {
      if (!googleUrl.test(page.url()))
        await page
          .getByRole("button", { name: "Sign in with Google" })
          .click({ timeout: 1_000 });
      await expect(page).toHaveURL(googleUrl);
    }).toPass();
    const state = new URL(page.url()).searchParams.get("state") ?? "";
    // 瀏覽器只留 state cookie 5 分鐘，過期就會不見
    await page.context().clearCookies({ name: /\.state$/ });
    // 提示幾秒後會自己消失，所以換頁前就開始等
    await Promise.all([
      page.getByText("Authorization failed. Please try again later.").waitFor(),
      page.goto(
        `${API_URL}/api/auth/callback/google?${new URLSearchParams({ code: "e2e", state })}`,
      ),
    ]);
    await expect(page).toHaveURL(
      /\/en\/auth\/sign-in\?redirectTo=(\/|%2F)orders(\/|%2F)board$/,
    );

    const signedIn = await submitUntilNotThrottled(
      page,
      "/api/auth/sign-in/email",
      "Sign in",
      async () => {
        await page.getByLabel("Email").fill(staff.email);
        await page
          .getByRole("textbox", { name: "Password" })
          .fill(staff.password);
      },
    );
    expect(signedIn.ok()).toBe(true);
    await page.waitForURL(/\/en\/auth\/two-factor/);
    await submitTotp(page, staff.secret);
    await expect(page).toHaveURL(/\/en\/orders\/board/);
  });

  test("skips the code on a trusted device", async ({ page, playwright }) => {
    const staff = await registerStaff(playwright);

    await submitPassword(page, staff);
    await page.getByRole("checkbox", { name: "Trust this device" }).check();
    await submitTotp(page, staff.secret);
    await expectOpensStore(page);
    await openAccountMenuItem(page, "Sign out");
    await confirmDialog(page, "Sign out");
    await expect(page).toHaveURL(/\/en\/auth\/sign-in/);

    expect(await submitPassword(page, staff)).toBe(false);
    await expectOpensStore(page);
  });

  test("switches between two accounts and signs one out", async ({
    page,
    playwright,
  }) => {
    const [first, second] = [
      await registerStaff(playwright),
      await registerStaff(playwright),
    ];
    await submitPassword(page, first);
    await submitTotp(page, first.secret);
    await expectOpensStore(page);

    await openAccountMenuItem(page, "Add account");
    await expect(page).toHaveURL(/\/en\/auth\/sign-in/);
    await submitPassword(page, second);
    await submitTotp(page, second.secret);
    await expectOpensStore(page);

    await openAccountMenuItem(page, new RegExp(first.email));
    await confirmDialog(page, "Switch account");
    await expect(
      page.getByText(`Successfully switched to ${first.email}`),
    ).toBeVisible();

    // 還有別的帳號時，登出後直接換過去
    await openAccountMenuItem(page, "Sign out");
    await confirmDialog(page, "Sign out");
    await expect(page.getByText(`Signed out of ${first.email}`)).toBeVisible();
    await expectOpensStore(page);
    const session = await page.request.get(`${API_URL}/api/auth/get-session`);
    expect(await session.json()).toMatchObject({
      user: { email: second.email },
    });
  });
});
