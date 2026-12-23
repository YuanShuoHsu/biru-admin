import {
  type APIRequestContext,
  type PlaywrightWorkerArgs,
  expect,
} from "@playwright/test";
import { randomUUID } from "node:crypto";

import {
  postAuth,
  registerCustomer,
  registerMember,
  signInWithTotp,
} from "./accounts";
import { API_URL } from "./catalogItems";
import { confirmDialog, openDialog, openFromRow, rowOf } from "./dialogs";
import { json, test } from "./staff";
import type { StoreFixture } from "./stores";

interface StoreDetail {
  invitations: { email: string; status: string }[];
  members: { id: string; role: string; user: { email: string } }[];
  teams: { id: string; name: string }[];
}

test.describe.configure({ timeout: 180_000 });

const storeDetail = async (
  request: APIRequestContext,
  { slug }: StoreFixture,
) =>
  json<StoreDetail>(
    await request.get(
      `${API_URL}/api/auth/organization/get-full-organization`,
      { params: { organizationSlug: slug } },
    ),
  );

const invite = async (
  storeAdmin: APIRequestContext,
  store: StoreFixture,
  email: string,
) =>
  json<{ id: string }>(
    await postAuth(storeAdmin, "organization/invite-member", {
      email,
      organizationId: store.id,
      role: "member",
    }),
  );

// 會登出或移除的人不能用整個 worker 共用的員工
const joinedMember = async (
  playwright: PlaywrightWorkerArgs["playwright"],
  storeAdmin: APIRequestContext,
  store: StoreFixture,
) => {
  const { email, password, request, secret } = await registerMember(playwright);
  await signInWithTotp(request, { email, password, secret });
  const { id } = await invite(storeAdmin, store, email);
  await json(
    await postAuth(request, "organization/accept-invitation", {
      invitationId: id,
    }),
  );

  return { email, request };
};

test("changes a member's role, then removes them", async ({
  colleague,
  page,
  store,
  storeAdmin,
}) => {
  const roleOf = async () =>
    (await storeDetail(storeAdmin, store)).members.find(
      ({ user }) => user.email === colleague.email,
    )?.role;
  expect(await roleOf()).toBe("admin");

  await page.goto(`/en/organizations/${store.slug}/members`);
  const row = rowOf(page, colleague.email);
  const dialog = await openFromRow(page, row, "Edit member");
  await dialog.getByRole("combobox", { name: "Role" }).click();
  await page.getByRole("option", { name: "Member", exact: true }).click();
  await dialog.getByRole("button", { name: "Confirm" }).click();
  await expect(
    page.getByText(`Member ${colleague.email} updated successfully`),
  ).toBeVisible();
  expect(await roleOf()).toBe("member");

  await openFromRow(page, row, "Remove member");
  await confirmDialog(page, "Remove member");
  await expect(page.getByText("Member removed successfully")).toBeVisible();
  await expect(row).toHaveCount(0);
  const refused = await colleague.request.get(
    `${API_URL}/api/auth/organization/get-full-organization`,
    { params: { organizationSlug: store.slug } },
  );
  expect(refused.status()).toBe(403);
});

test("removes several members together", async ({
  colleague,
  page,
  playwright,
  store,
  storeAdmin,
}) => {
  const other = await joinedMember(playwright, storeAdmin, store);
  await other.request.dispose();

  await page.goto(`/en/organizations/${store.slug}/members`);
  const removeSelected = page.getByRole("button", {
    name: "Remove Selected Members (2)",
  });
  await expect(async () => {
    const enter = page.getByRole("button", { name: "Batch Remove Members" });
    if (await enter.isVisible()) await enter.click({ timeout: 1_000 });
    for (const { email } of [colleague, other])
      await rowOf(page, email).getByRole("checkbox").check({ timeout: 1_000 });
    await expect(removeSelected).toBeEnabled({ timeout: 1_000 });
  }).toPass();
  await removeSelected.click();
  await confirmDialog(page, "Remove Selected Members (2)");
  await expect(page.getByText("Removed 2 members")).toBeVisible();
  // 只剩標題列和店主
  await expect(page.getByRole("row")).toHaveCount(2);
  expect((await storeDetail(storeAdmin, store)).members).toHaveLength(1);
});

test("a member leaves their only store and is signed out", async ({
  browser,
  playwright,
  store,
  storeAdmin,
}) => {
  const member = await joinedMember(playwright, storeAdmin, store);
  const context = await browser.newContext({
    storageState: await member.request.storageState(),
  });
  const page = await context.newPage();

  await page.goto(`/en/organizations/${store.slug}/members`);
  await openFromRow(page, rowOf(page, member.email), "Leave organization");
  await confirmDialog(page, "Leave organization");
  await expect(
    page.getByText("You have left the organization successfully"),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/en\/auth\/sign-in/);
  expect((await storeDetail(storeAdmin, store)).members).toHaveLength(1);
  await context.close();
  await member.request.dispose();
});

test("shows a member on the website only while they agree", async ({
  browser,
  colleague,
  page,
  request,
  store,
}) => {
  const shownNames = async () =>
    (
      await json<{ firstName: string }[]>(
        await request.get(`${API_URL}/api/organizations/${store.slug}/team`),
      )
    ).map(({ firstName }) => firstName);
  expect(await shownNames()).toEqual([]);
  const context = await browser.newContext({
    storageState: await colleague.request.storageState(),
  });
  const memberPage = await context.newPage();
  await memberPage.goto(`/en/organizations/${store.slug}/members`);

  // 開關旁沒有文字，每列只有這一個
  const toggleOf = (target: typeof page) =>
    rowOf(target, colleague.email).getByRole("switch");
  const turnOn = memberPage.getByRole("dialog", { name: "Show on website" });
  await expect(async () => {
    if (!(await turnOn.isVisible()))
      await toggleOf(memberPage).click({ timeout: 1_000 });
    await expect(turnOn).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await confirmDialog(memberPage, "Show on website");
  await expect(memberPage.getByText("Now shown on the website")).toBeVisible();
  expect(await shownNames()).toEqual([colleague.name]);
  await context.close();

  await page.goto(`/en/organizations/${store.slug}/members`);
  const turnOff = page.getByRole("dialog", { name: "Remove from website" });
  await expect(async () => {
    if (!(await turnOff.isVisible()))
      await toggleOf(page).click({ timeout: 1_000 });
    await expect(turnOff).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await confirmDialog(page, "Remove from website");
  await expect(
    page.getByText(`Removed ${colleague.email} from the website`),
  ).toBeVisible();
  // 別人只能關，不能替他開
  await expect(toggleOf(page)).toBeDisabled();
  expect(await shownNames()).toEqual([]);
});

test("cancels invitations one at a time and together", async ({
  page,
  store,
  storeAdmin,
}) => {
  const [alone, first, second, kept] = Array.from(
    { length: 4 },
    () => `e2e-${randomUUID()}@e2e.test`,
  );
  for (const email of [alone, first, second, kept])
    await invite(storeAdmin, store, email);

  await page.goto(`/en/organizations/${store.slug}/invitations`);
  await openFromRow(page, rowOf(page, alone), "Cancel invitation");
  await confirmDialog(page, "Cancel invitation");
  await expect(
    page.getByText(`Invitation to ${alone} canceled successfully`),
  ).toBeVisible();
  await expect(rowOf(page, alone)).toHaveCount(0);

  await page.getByRole("button", { name: "Batch Cancel Invitations" }).click();
  for (const email of [first, second])
    await rowOf(page, email).getByRole("checkbox").check();
  await page
    .getByRole("button", { name: "Cancel Selected Invitations (2)" })
    .click();
  await confirmDialog(page, "Cancel Selected Invitations (2)");
  await expect(page.getByText("Canceled 2 invitations")).toBeVisible();
  await expect(rowOf(page, kept)).toBeVisible();
  await expect(page.getByRole("row")).toHaveCount(2);

  const { invitations } = await storeDetail(storeAdmin, store);
  expect(
    invitations
      .filter(({ status }) => status === "pending")
      .map(({ email }) => email),
  ).toEqual([kept]);
});

test("creates a team, puts people in it and takes one out", async ({
  colleague,
  page,
  store,
  storeAdmin,
}) => {
  await page.goto(`/en/organizations/${store.slug}/teams`);
  const created = await openDialog(page, "Add team");
  await created.getByRole("textbox", { name: "Team name" }).fill("Bar");
  await created.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByText("Bar created successfully")).toBeVisible();

  const renamed = await openFromRow(page, rowOf(page, "Bar"), "Edit team");
  await renamed.getByRole("textbox", { name: "Team name" }).fill("Kitchen");
  await renamed.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByText("Kitchen updated successfully")).toBeVisible();

  await rowOf(page, "Kitchen")
    .getByRole("button", { name: "Manage Members" })
    .click();
  await expect(page).toHaveURL(/\/teams\/[^/]+$/);
  const addMember = async (name: RegExp) => {
    const dialog = await openDialog(page, "Add team member");
    await dialog.getByRole("combobox", { name: "Member" }).click();
    await page.getByRole("option", { name }).click();
    await dialog.getByRole("button", { name: "Confirm" }).click();
    await expect(dialog).toBeHidden();
  };
  const { members, teams } = await storeDetail(storeAdmin, store);
  const owner = members.find(({ role }) => role === "owner")!.user.email;
  const teamId = teams.find(({ name }) => name === "Kitchen")!.id;
  // 自己不在組別裡時，只能先加自己
  await addMember(new RegExp(owner));
  await expect(rowOf(page, owner)).toBeVisible();
  await addMember(new RegExp(colleague.email));
  await expect(rowOf(page, colleague.email)).toBeVisible();

  await openFromRow(page, rowOf(page, colleague.email), "Remove from team");
  await confirmDialog(page, "Remove from team");
  await expect(
    page.getByText(`${colleague.email} removed from team Kitchen successfully`),
  ).toBeVisible();
  await expect(rowOf(page, colleague.email)).toHaveCount(0);
  const teamMembers = await json<unknown[]>(
    await storeAdmin.get(`${API_URL}/api/auth/organization/list-team-members`, {
      params: { teamId },
    }),
  );
  expect(teamMembers).toHaveLength(1);
});

test("deletes teams one at a time and together", async ({
  page,
  store,
  storeAdmin,
}) => {
  for (const name of ["Alone", "First", "Second"])
    await json(
      await postAuth(storeAdmin, "organization/create-team", {
        name,
        organizationId: store.id,
      }),
    );
  await page.goto(`/en/organizations/${store.slug}/teams`);

  await openFromRow(page, rowOf(page, "Alone"), "Delete team");
  await confirmDialog(page, "Delete team");
  await expect(page.getByText("Alone deleted successfully")).toBeVisible();
  await expect(rowOf(page, "Alone")).toHaveCount(0);

  await page.getByRole("button", { name: "Batch Delete Teams" }).click();
  for (const name of ["First", "Second"])
    await rowOf(page, name).getByRole("checkbox").check();
  await page.getByRole("button", { name: "Delete Selected Teams (2)" }).click();
  await confirmDialog(page, "Delete Selected Teams (2)");
  await expect(page.getByText("Deleted 2 teams")).toBeVisible();
  await expect(rowOf(page, "Second")).toHaveCount(0);
  // 開店時自動建立的那組還在
  expect(
    (await storeDetail(storeAdmin, store)).teams.map(({ name }) => name),
  ).toEqual([store.name]);
});

test("sends a member without two-step verification to turn it on", async ({
  browser,
  playwright,
  store,
  storeAdmin,
}) => {
  const { email, request } = await registerCustomer(playwright);
  const { id } = await invite(storeAdmin, store, email);
  await json(
    await postAuth(request, "organization/accept-invitation", {
      invitationId: id,
    }),
  );
  const context = await browser.newContext({
    storageState: await request.storageState(),
  });
  const page = await context.newPage();

  // 測試環境沒有開前台，只確認有帶去前台的帳號設定
  await Promise.all([
    page.waitForRequest(
      "http://localhost:3000/en/auth/settings?reason=twoFactorRequired",
    ),
    page
      .goto(`/en/orders/board?organization=${store.slug}`)
      .catch(() => undefined),
  ]);

  await context.close();
  await request.dispose();
});
