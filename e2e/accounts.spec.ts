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

const SIGNED_OUT = { cookies: [], origins: [] };

// 登入、註冊和重設密碼的限流要排隊等
test.describe.configure({ timeout: 180_000 });

const expectOpensStore = async (page: Page) => {
  await expect(page).toHaveURL(/\/en\/dashboard/);
  await expect(page.getByRole("combobox", { name: "Organization" })).toHaveText(
    "E2E Store",
  );
};

test.describe("as the owner", () => {
  test.use({ storageState: storageStateOf("OWNER") });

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
      page.getByText("If this email is registered, we'll send a reset link"),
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

  test("signs in with the emailed code", async ({ page, playwright }) => {
    const staff = await registerStaff(playwright);

    await submitPassword(page, staff);
    await page
      .getByRole("button", { name: "Use an email code instead" })
      .click();
    const sent = await submitUntilNotThrottled(
      page,
      "/api/auth/two-factor/send-otp",
      "Send code",
    );
    expect(sent.ok()).toBe(true);
    const code = await readMailCode(staff.email);
    const verified = await submitUntilNotThrottled(
      page,
      "/api/auth/two-factor/verify-otp",
      "Verify",
      () => page.getByLabel("Verification code").fill(code),
    );
    expect(verified.ok()).toBe(true);
    await expectOpensStore(page);
  });
});
