import {
  type APIRequestContext,
  type Page,
  expect,
  test,
} from "@playwright/test";
import { randomUUID } from "node:crypto";

import {
  postAuth,
  registerCustomer,
  registerMember,
  registerStaff,
} from "./accounts";
import { storageStateOf } from "./auth";
import { API_URL } from "./catalogItems";
import { confirmDialog, openDialog, openFromRow, rowOf } from "./dialogs";
import { json } from "./staff";

interface ListedUser {
  banned: boolean | null;
  banReason: string | null;
  bio: string | null;
  email: string;
  emailVerified: boolean;
  id: string;
  role: string;
}

test.use({ storageState: storageStateOf("PLATFORM_ADMIN") });
// 登入和註冊的限流要排隊等
test.describe.configure({ timeout: 180_000 });

const findUsers = async (request: APIRequestContext, email: string) =>
  (
    await json<{ data: ListedUser[] }>(
      await request.get(`${API_URL}/api/users/list`, {
        params: { quickFilterValue: email },
      }),
    )
  ).data;

const openUsers = (page: Page, email: string) =>
  page.goto(`/en/admins?quickFilterValue=${encodeURIComponent(email)}`);

const createUser = async (page: Page, email: string) =>
  json(
    await postAuth(page.request, "admin/create-user", {
      data: { emailSubscribed: false, firstName: "E2E", lang: "en" },
      email,
      name: "E2E",
      password: `Aa1-${randomUUID()}`,
      role: "user",
    }),
  );

const isSignedIn = async (request: APIRequestContext) =>
  !!(await json(await request.get(`${API_URL}/api/auth/get-session`)));

const signInStatus = async (
  request: APIRequestContext,
  email: string,
  password: string,
) => (await postAuth(request, "sign-in/email", { email, password })).status();

test("adds a user, edits them and makes them a platform admin", async ({
  page,
}) => {
  const email = `e2e-${randomUUID()}@e2e.test`;
  const password = `Aa1-${randomUUID()}`;
  await openUsers(page, email);

  const created = await openDialog(page, "Add user");
  await created.getByRole("textbox", { name: "First name" }).fill("Newcomer");
  await created.getByRole("textbox", { name: "Email" }).fill(email);
  await created
    .getByRole("textbox", { name: "Password", exact: true })
    .fill(password);
  await created
    .getByRole("textbox", { name: "Confirm password" })
    .fill(password);
  await created.getByRole("combobox", { name: "Role" }).click();
  await page.getByRole("option", { name: "User", exact: true }).click();
  await created.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByText(`User ${email} created`)).toBeVisible();
  const row = rowOf(page, email);
  await expect(row.getByText("Newcomer")).toBeVisible();

  const edited = await openFromRow(page, row, "Edit user");
  await edited.getByRole("textbox", { name: "First name" }).fill("Renamed");
  await edited.getByRole("textbox", { name: "Bio" }).fill("Likes latte");
  await edited.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByText(`${email} updated`)).toBeVisible();
  await expect(row.getByText("Renamed")).toBeVisible();

  const role = await openFromRow(page, row, "Change role");
  await role.getByRole("combobox", { name: "Role" }).click();
  await page.getByRole("option", { name: "Platform Admin" }).click();
  await role.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByText(`Role updated for ${email}`)).toBeVisible();
  expect(await findUsers(page.request, email)).toMatchObject([
    { bio: "Likes latte", emailVerified: false, role: "admin" },
  ]);
});

test("sets a new password and signs the user out everywhere", async ({
  page,
  playwright,
}) => {
  const { email, password, request } = await registerCustomer(playwright);
  const newPassword = `${password}-new`;
  expect(await isSignedIn(request)).toBe(true);

  await openUsers(page, email);
  const dialog = await openFromRow(page, rowOf(page, email), "Set password");
  await dialog.getByRole("textbox", { name: "New password" }).fill(newPassword);
  await dialog
    .getByRole("textbox", { name: "Confirm password" })
    .fill(newPassword);
  await dialog
    .getByRole("checkbox", { name: "Sign this user out of all devices" })
    .check();
  await dialog.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByText(`Password updated for ${email}`)).toBeVisible();
  await expect(dialog).toBeHidden();

  expect(await isSignedIn(request)).toBe(false);
  expect(await signInStatus(request, email, password)).toBe(401);
  expect(await signInStatus(request, email, newPassword)).toBe(200);
  await request.dispose();
});

test("bans a user, who can sign in again once unbanned", async ({
  page,
  playwright,
}) => {
  const { email, password, request } = await registerCustomer(playwright);

  await openUsers(page, email);
  const row = rowOf(page, email);
  const dialog = await openFromRow(page, row, "Ban user");
  await dialog.getByRole("textbox", { name: "Ban reason" }).fill("Spam orders");
  await dialog.getByRole("combobox", { name: "Ban duration" }).click();
  await page.getByRole("option", { name: "7 days" }).click();
  await dialog.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByText(`${email} has been banned`)).toBeVisible();
  expect(await findUsers(page.request, email)).toMatchObject([
    { banned: true, banReason: "Spam orders" },
  ]);
  expect(await isSignedIn(request)).toBe(false);
  expect(await signInStatus(request, email, password)).toBe(403);

  await openFromRow(page, row, "Unban user");
  await confirmDialog(page, "Unban user");
  await expect(page.getByText(`${email} has been unbanned`)).toBeVisible();
  expect(await signInStatus(request, email, password)).toBe(200);
  await request.dispose();
});

test("impersonates a member of staff, then returns to the same list", async ({
  page,
  playwright,
}) => {
  const { email } = await registerStaff(playwright);
  await openUsers(page, email);

  await openFromRow(page, rowOf(page, email), "Impersonate");
  await confirmDialog(page, "Impersonate");
  await expect(page.getByText(`Now impersonating ${email}`)).toBeVisible();
  await expect(page).toHaveURL(/\/en\/dashboard/);
  await expect(page.getByRole("combobox", { name: "Organization" })).toHaveText(
    "E2E Store",
  );

  await openDialog(page, `Impersonating: ${email}`, "Stop impersonating");
  await confirmDialog(page, "Stop impersonating");
  await expect(page.getByText("Returned to admin account")).toBeVisible();
  await expect(page).toHaveURL(/\/en\/admins\?/);
  await expect(rowOf(page, email)).toBeVisible();
});

test("signs a user out of one device, then the rest", async ({
  page,
  playwright,
}) => {
  const { email, password, request } = await registerCustomer(playwright);
  const others = await Promise.all(
    [1, 2].map(() =>
      playwright.request.newContext({
        storageState: { cookies: [], origins: [] },
      }),
    ),
  );
  for (const other of others)
    expect(await signInStatus(other, email, password)).toBe(200);
  const devices = [request, ...others];
  const signedInCount = async () =>
    (await Promise.all(devices.map(isSignedIn))).filter(Boolean).length;
  expect(await signedInCount()).toBe(3);

  await openUsers(page, email);
  await rowOf(page, email)
    .getByRole("button", { name: "User Sessions" })
    .click();
  await expect(page).toHaveURL(/\/en\/admins\/[^?]+/);
  const rows = page
    .getByRole("row")
    .filter({ has: page.getByRole("gridcell") });
  await expect(rows).toHaveCount(3);
  await openFromRow(page, rows.first(), "Revoke session");
  await confirmDialog(page, "Revoke session");
  await expect(page.getByText(`Revoked a session for ${email}`)).toBeVisible();
  await expect(rows).toHaveCount(2);
  expect(await signedInCount()).toBe(2);

  await page.getByRole("button", { name: "Batch Revoke Sessions" }).click();
  for (const index of [0, 1])
    await rows.nth(index).getByRole("checkbox").check();
  await page
    .getByRole("button", { name: "Revoke Selected Sessions (2)" })
    .click();
  await confirmDialog(page, "Revoke Selected Sessions (2)");
  await expect(page.getByText("Revoked 2 sessions")).toBeVisible();
  expect(await signedInCount()).toBe(0);
  await Promise.all(devices.map((device) => device.dispose()));
});

test("resets a user's two-step verification so they can set it up again", async ({
  page,
  playwright,
}) => {
  const { email, password, request } = await registerMember(playwright);
  const [{ id }] = await findUsers(page.request, email);

  await page.goto(`/en/admins/${id}`);
  await openDialog(page, "Reset two-step verification");
  await confirmDialog(page, "Reset two-step verification");
  await expect(
    page.getByText(`Two-step verification reset for ${email}`),
  ).toBeVisible();
  expect(await isSignedIn(request)).toBe(false);

  expect(await signInStatus(request, email, password)).toBe(200);
  expect(await isSignedIn(request)).toBe(true);
  expect(
    (await postAuth(request, "two-factor/enable", { password })).status(),
  ).toBe(200);
  await request.dispose();
});

test("deletes users one at a time and together", async ({ page }) => {
  const batch = randomUUID();
  const [alone, first, second, kept] = [1, 2, 3, 4].map(
    (index) => `e2e-${batch}-${index}@e2e.test`,
  );
  for (const email of [alone, first, second, kept])
    await createUser(page, email);

  await openUsers(page, batch);
  await openFromRow(page, rowOf(page, alone), "Delete user");
  await confirmDialog(page, "Delete user");
  await expect(page.getByText(`User ${alone} deleted`)).toBeVisible();
  await expect(rowOf(page, alone)).toHaveCount(0);

  await page.getByRole("button", { name: "Batch Delete Users" }).click();
  for (const email of [first, second])
    await rowOf(page, email).getByRole("checkbox").check();
  await page.getByRole("button", { name: "Delete Selected Users (2)" }).click();
  await confirmDialog(page, "Delete Selected Users (2)");
  await expect(page.getByText("Deleted 2 users")).toBeVisible();
  expect(
    (await findUsers(page.request, batch)).map(({ email }) => email),
  ).toEqual([kept]);
});
