import { expect } from "@playwright/test";

import type { OrganizationResponse } from "@/types/organizations";

import { registerPlatformAdmin } from "./accounts";
import { API_URL, getJson } from "./catalogItems";
import {
  confirmDialog,
  fillDate,
  openDialog,
  openFromRow,
  openRowDialog,
  rowOf,
} from "./dialogs";
import { addDays, dateDigits, today } from "./staff";
import { newStoreName, test } from "./stores";

const ORGANIZATIONS_URL = `${API_URL}/api/organizations`;

test("opens a store, renames it and deletes it", async ({
  page,
  store: source,
  storeAdmin,
}) => {
  test.slow();

  const name = newStoreName();
  const station = await storeAdmin.post(
    `${ORGANIZATIONS_URL}/${source.slug}/kitchen-stations`,
    { data: { name: "Bar" } },
  );
  expect(station.ok(), await station.text()).toBe(true);
  await page.goto("/en/organizations");

  await test.step("open", async () => {
    // 地址要在選單打開前載入好，不然選單變高後，後面的門市會掉到畫面外
    const addresses = page.waitForResponse(ORGANIZATIONS_URL);
    const dialog = await openDialog(page, "Add store");
    await addresses;
    await dialog.getByRole("textbox", { name: "Store name" }).fill(name);
    await dialog.getByRole("textbox", { name: "Slug" }).fill(name);
    await dialog.getByRole("textbox", { name: "Street address" }).fill("1 Rd");
    await dialog.getByRole("textbox", { name: "City / Town" }).fill("大園區");
    await dialog
      .getByRole("textbox", { name: "State / Province" })
      .fill("桃園市");
    await dialog.getByRole("combobox", { name: "Country" }).fill("(TW)");
    await page.getByRole("option", { name: /\(TW\)/ }).click();
    await dialog
      .getByRole("combobox", { name: "Copy kitchen stations" })
      .click();
    await page.getByRole("option", { name: source.name }).click();
    await confirmDialog(page, "Add store");
    await expect(
      page.getByText("Copied 1 kitchen station and 0 shift types"),
    ).toBeVisible();
    await expect(rowOf(page, name).first()).toBeVisible();

    expect(
      await getJson<OrganizationResponse>(
        page.request,
        `${ORGANIZATIONS_URL}/${name}`,
      ),
    ).toMatchObject({
      addressCountry: "TW",
      addressLocality: "大園區",
      addressRegion: "桃園市",
      comingSoon: true,
      name,
      openingDate: null,
      streetAddress: "1 Rd",
    });
    await expect(rowOf(page, name).first()).toContainText("Coming soon");
  });

  await test.step("announce the opening date, then open", async () => {
    await page.goto(`/en/organizations/${name}/opening`);
    const openingDate = addDays(today(), 30);
    const dialog = await openDialog(page, "Edit opening settings");
    await fillDate(page, dialog, "Opening date", dateDigits(openingDate));
    await confirmDialog(page, "Edit opening settings");
    await expect(page.getByText("Coming soon", { exact: true })).toBeVisible();
    await expect(page.getByText("Not set")).toHaveCount(0);
    await expect(
      page.getByRole("link", { name: "Open storefront" }),
    ).toHaveAttribute("href", new RegExp(`/en/order/pickup/${name}$`));
    expect(
      await getJson<OrganizationResponse>(
        page.request,
        `${ORGANIZATIONS_URL}/${name}`,
      ),
    ).toMatchObject({ comingSoon: true, openingDate });

    const reopened = await openDialog(page, "Edit opening settings");
    await reopened.getByRole("switch", { name: "Not open yet" }).click();
    await confirmDialog(page, "Edit opening settings");
    await expect(page.getByText("Open", { exact: true })).toBeVisible();
    expect(
      await getJson<OrganizationResponse>(
        page.request,
        `${ORGANIZATIONS_URL}/${name}`,
      ),
    ).toMatchObject({ comingSoon: false, openingDate: null });

    await page.goto("/en/organizations");
  });

  const renamed = `${name} new`;
  await test.step("rename and change the slug", async () => {
    const dialog = await openRowDialog(page, name, "Edit store");
    await dialog.getByRole("textbox", { name: "Store name" }).fill(renamed);
    await dialog.getByRole("textbox", { name: "Slug" }).fill(`${name}-new`);
    await confirmDialog(page, "Edit store");
    await expect(rowOf(page, renamed)).toContainText(`${name}-new`);

    // 舊網址的客人還找得到這間門市
    for (const slug of [name, `${name}-new`])
      expect(
        (
          await getJson<OrganizationResponse>(
            page.request,
            `${ORGANIZATIONS_URL}/${slug}`,
          )
        ).name,
      ).toBe(renamed);
  });

  await test.step("delete", async () => {
    const dialog = await openRowDialog(page, renamed, "Delete store");
    await dialog.getByRole("textbox").fill(name);
    await dialog.getByRole("button", { name: "Confirm" }).click();
    await expect(dialog.getByRole("textbox")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await dialog.getByRole("textbox").fill(renamed);
    await confirmDialog(page, "Delete store");

    await expect(rowOf(page, renamed)).toHaveCount(0);
    expect(
      (await page.request.get(`${ORGANIZATIONS_URL}/${name}-new`)).status(),
    ).toBe(404);
  });
});

test("closes a store and reopens it", async ({ page, request, store }) => {
  const isListed = async () =>
    (await getJson<OrganizationResponse[]>(request, ORGANIZATIONS_URL)).some(
      ({ id }) => id === store.id,
    );
  expect(await isListed()).toBe(true);

  await page.goto("/en/organizations");
  await openRowDialog(page, store.name, "Close store");
  await confirmDialog(page, "Close store");
  await expect(rowOf(page, store.name).first()).toContainText("Closed");
  await expect.poll(isListed).toBe(false);

  await openRowDialog(page, store.name, "Reopen store");
  await confirmDialog(page, "Reopen store");
  await expect(rowOf(page, store.name).first()).toContainText("Open");
  await expect.poll(isListed).toBe(true);
});

test("lets another platform admin join a store, then confirms them as its owner", async ({
  browser,
  page: ownerPage,
  playwright,
  store,
}) => {
  test.slow();

  const other = await registerPlatformAdmin(playwright);
  const context = await browser.newContext({
    storageState: await other.storageState(),
  });
  const page = await context.newPage();
  // 其他測試也在開門市，用搜尋避免排到第二頁
  await page.goto("/en/organizations");
  const search = page.getByPlaceholder("Please enter your search keywords");
  await expect(async () => {
    if (!(await search.isVisible()))
      await page
        .getByRole("button", { name: "Search", exact: true })
        .click({ timeout: 1_000 });
    await search.fill(store.name, { timeout: 1_000 });
    await expect(rowOf(page, store.name).first()).toBeVisible({
      timeout: 1_000,
    });
  }).toPass();
  await expect(rowOf(page, store.name).first()).toContainText("Not joined");

  await openRowDialog(page, store.name, "Join as platform admin");
  await confirmDialog(page, "Join as platform admin");
  await expect(rowOf(page, store.name).first()).toContainText(
    "Joined as platform admin",
  );
  await expect(
    rowOf(page, store.name).first().getByRole("button", { name: "Manage" }),
  ).toBeVisible();

  const { user } = await getJson<{ user: { email: string } }>(
    other,
    `${API_URL}/api/auth/get-session`,
  );
  await context.close();
  await other.dispose();

  await ownerPage.goto(`/en/organizations/${store.slug}/members`);
  const row = rowOf(ownerPage, user.email);
  await openFromRow(ownerPage, row, "Confirm as store owner");
  await confirmDialog(ownerPage, "Confirm as store owner");
  await expect(
    ownerPage.getByText(`Confirmed ${user.email} as a store owner`),
  ).toBeVisible();
  await expect(row.getByText("Owner", { exact: true })).toBeVisible();
});

test("offers a platform admin to join when opening a store they have not joined", async ({
  browser,
  playwright,
  store,
}) => {
  const other = await registerPlatformAdmin(playwright);
  const context = await browser.newContext({
    storageState: await other.storageState(),
  });
  const page = await context.newPage();

  await page.goto(`/en/inventory/ingredients?organization=${store.slug}`);
  await openDialog(page, "Join as platform admin");
  await confirmDialog(page, "Join as platform admin");
  await expect(
    page.getByRole("button", { name: "Create ingredient" }),
  ).toBeVisible();

  await context.close();
  await other.dispose();
});

test("sets the operating type and ECPay merchants", async ({ page, store }) => {
  await page.goto(`/en/organizations/${store.slug}/ecpay-merchants`);

  await test.step("operating type", async () => {
    const dialog = await openDialog(page, "Set operating type");
    await dialog.getByRole("combobox", { name: "Operating type" }).click();
    await page.getByRole("option", { name: "Franchise", exact: true }).click();
    await confirmDialog(page, "Set operating type");
    await expect(page.getByText("Franchise", { exact: true })).toBeVisible();
    await expect(
      page.getByText(
        "Unavailable: franchise stores need their own payment merchant",
      ),
    ).toBeVisible();
  });

  const merchantsUrl = `${ORGANIZATIONS_URL}/${store.id}/ecpay-merchants`;
  for (const { kind, merchantId } of [
    { kind: "payment", merchantId: "3002607" },
    { kind: "invoice", merchantId: "2000132" },
  ])
    await test.step(`${kind} merchant`, async () => {
      const dialog = await openDialog(page, `Set ${kind} merchant`);
      await dialog
        .getByRole("textbox", { name: "Merchant ID" })
        .fill(merchantId);
      await dialog.getByLabel("HashKey").fill("a1".repeat(7));
      await dialog.getByLabel("HashIV").fill("b2".repeat(8));
      await dialog.getByRole("button", { name: "Confirm" }).click();
      await expect(
        dialog.getByText("Must be 16 letters or digits"),
      ).toBeVisible();

      await dialog.getByLabel("HashKey").fill("a1".repeat(8));
      if (kind === "payment")
        await dialog.getByLabel("Credit check code").fill("59997889");
      await confirmDialog(page, `Set ${kind} merchant`);
      await expect(page.getByText(merchantId, { exact: true })).toBeVisible();

      const response = await page.request.get(merchantsUrl);
      const body = await response.text();
      expect(JSON.parse(body)).toMatchObject({
        [kind]: { configured: true, merchantId },
      });
      // 金鑰存進去後不能再讀出來
      expect(body).not.toContain("a1".repeat(8));
      expect(body).not.toContain("b2".repeat(8));
      expect(body).not.toContain("59997889");
    });

  await expect(
    page.getByText("Collected through this store's merchant account"),
  ).toBeVisible();

  await test.step("remove the payment merchant", async () => {
    await openDialog(page, "Remove payment merchant");
    await confirmDialog(page, "Remove payment merchant");
    await expect(page.getByText("3002607", { exact: true })).toHaveCount(0);
    expect(await getJson(page.request, merchantsUrl)).toMatchObject({
      invoice: { configured: true, merchantId: "2000132" },
      payment: { configured: false, merchantId: null },
    });
  });

  await test.step("remove the invoice merchant", async () => {
    await openDialog(page, "Remove invoice merchant");
    await confirmDialog(page, "Remove invoice merchant");
    await expect(page.getByText("2000132", { exact: true })).toHaveCount(0);
    expect(await getJson(page.request, merchantsUrl)).toMatchObject({
      invoice: { configured: false, merchantId: null },
    });
  });
});

// 測試環境沒設平台金鑰，等同還沒開通
test("hides delivery platforms until their keys are set", async ({
  page,
  store,
}) => {
  await page.goto(`/en/organizations/${store.slug}/tablets`);
  await expect(
    page.getByRole("tab", { name: "Tablets", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("tab", { name: "Delivery platforms" }),
  ).toHaveCount(0);

  await page.goto(`/en/organizations/${store.slug}/delivery-platforms`);
  await expect(
    page.getByRole("heading", { name: "Page not found" }),
  ).toBeVisible();

  expect(
    await getJson(
      page.request,
      `${ORGANIZATIONS_URL}/${store.id}/delivery-platforms`,
    ),
  ).toEqual([]);
});

test("saves the store's tax registration", async ({ page, store }) => {
  await page.goto(`/en/organizations/${store.slug}/tax-registration`);
  const dialog = await openDialog(page, "Edit tax registration");
  const taxId = dialog.getByRole("textbox", { name: "Business ID number" });

  await fillDate(page, dialog, "Business suspended from", "01012030");
  await fillDate(page, dialog, "Business resumed on", "02012030");
  // 檢查碼不對的統編不能存
  await taxId.fill("12345678");
  await dialog.getByRole("button", { name: "Confirm" }).click();
  await expect(taxId).toHaveAttribute("aria-invalid", "true");

  await taxId.fill("04595257");
  await expect(taxId).toHaveAttribute("aria-invalid", "false");
  await expect(
    dialog.getByRole("group", { name: "Business suspended from" }),
  ).toHaveText(/01.*01.*2030/);
  await expect(
    dialog.getByRole("group", { name: "Business resumed on" }),
  ).toHaveText(/02.*01.*2030/);
  const [saved] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().endsWith("/tax-registration") &&
        response.request().method() === "PUT",
    ),
    dialog.getByRole("button", { name: "Confirm" }).click(),
  ]);
  expect(saved.status(), await saved.text()).toBe(200);
  await expect(dialog).toBeHidden();

  await expect(page.getByText("04595257", { exact: true })).toBeVisible();
  expect(
    await getJson(
      page.request,
      `${ORGANIZATIONS_URL}/${store.slug}/tax-registration`,
    ),
  ).toEqual({
    taxDeregisteredOn: null,
    taxId: "04595257",
    taxResumedOn: "2030-02-01",
    taxSuspendedFrom: "2030-01-01",
  });
});

test("decides what the store may set on its own menu", async ({
  page,
  store,
}) => {
  const permissionsOf = async () => {
    const { allowLocalMenuItems, allowLocalPricing } =
      await getJson<OrganizationResponse>(
        page.request,
        `${ORGANIZATIONS_URL}/${store.slug}`,
      );

    return { allowLocalMenuItems, allowLocalPricing };
  };
  const before = await permissionsOf();
  const after = {
    allowLocalMenuItems: !before.allowLocalMenuItems,
    allowLocalPricing: !before.allowLocalPricing,
  };

  await page.goto(`/en/organizations/${store.slug}/menu-settings`);
  const dialog = await openDialog(page, "Edit menu permissions");
  await dialog
    .getByRole("switch", { name: "Store-exclusive items" })
    .setChecked(after.allowLocalMenuItems);
  await dialog
    .getByRole("switch", { name: "Store pricing" })
    .setChecked(after.allowLocalPricing);
  await confirmDialog(page, "Edit menu permissions");
  await expect.poll(permissionsOf).toEqual(after);
});
