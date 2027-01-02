import {
  type APIRequestContext,
  type Locator,
  type Page,
  expect,
} from "@playwright/test";
import { randomUUID } from "node:crypto";

import type {
  Coupon,
  CouponListResponse,
  CreateCouponDto,
} from "@/types/coupons";

import { registerCustomer } from "./accounts";
import { storageStateOf } from "./auth";
import { API_URL, STORE_URL, getJson, listItem, test } from "./catalogItems";
import { confirmDialog, rowOf } from "./dialogs";
import { createCashOrder, moveOrderTo } from "./orders";
import { createPartnerCode } from "./partners";

const COUPONS_URL = `${API_URL}/api/coupons`;

test.use({ storageState: storageStateOf("PLATFORM_ADMIN") });

const newCode = () => `E2E-${randomUUID().slice(0, 8).toUpperCase()}`;

const openCoupons = (page: Page, code: string) =>
  page.goto(`/en/coupons?${new URLSearchParams({ quickFilterValue: code })}`);

const createCoupon = async (
  request: APIRequestContext,
  coupon: Partial<CreateCouponDto> & { code: string },
) => {
  const response = await request.post(COUPONS_URL, {
    data: { discountType: "fixed", discountValue: 30, ...coupon },
  });
  expect(response.ok(), await response.text()).toBe(true);

  return (await response.json()) as Coupon;
};

const storeIdOf = async (request: APIRequestContext) => {
  const response = await request.get(STORE_URL);

  return ((await response.json()) as { id: string }).id;
};

const chooseOption = async (
  page: Page,
  dialog: Locator,
  field: RegExp | string,
  option: RegExp | string,
) => {
  await dialog.getByRole("combobox", { name: field }).click();
  await page.getByRole("option", { name: option }).click();
};

const openCouponForm = async (page: Page, code: string) => {
  await openCoupons(page, code);
  const dialog = page.getByRole("dialog", { name: "Create coupon" });
  // 水合前按下去不會有反應
  await expect(async () => {
    if (!(await dialog.isVisible()))
      await page
        .getByRole("button", { name: "Create coupon" })
        .click({ timeout: 1_000 });
    await expect(dialog).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await dialog.getByRole("textbox", { name: "Code" }).fill(code);
  await dialog.getByRole("textbox", { name: "Discount value" }).fill("30");

  return dialog;
};

// 清單在窄螢幕不會畫出右邊的欄位，存下的內容從 API 核對
const saveCoupon = async (
  page: Page,
  title: "Create coupon" | "Edit coupon",
) => {
  const [response] = await Promise.all([
    page.waitForResponse(
      (response) =>
        ["PATCH", "POST"].includes(response.request().method()) &&
        response.url().startsWith(COUPONS_URL),
    ),
    confirmDialog(page, title),
  ]);
  expect(response.ok(), await response.text()).toBe(true);
  const { id } = (await response.json()) as Coupon;
  const saved = await page.request.get(`${COUPONS_URL}/${id}`);

  return (await saved.json()) as Coupon;
};

const fillDateTime = async (
  page: Page,
  dialog: Locator,
  label: RegExp,
  digits: string,
) => {
  await dialog
    .getByRole("group", { name: label })
    .getByRole("spinbutton", { name: "Month" })
    .click();
  await page.keyboard.type(digits);
};

test("creates a coupon with limits, then edits, disables and deletes it", async ({
  page,
}) => {
  test.slow();

  const code = newCode();
  const dialog = await openCouponForm(page, code);
  await chooseOption(page, dialog, "Applicable stores", "E2E Store");
  await dialog
    .getByRole("textbox", { name: "Minimum order amount" })
    .fill("200");
  await dialog.getByRole("textbox", { name: "Total usage limit" }).fill("100");
  await dialog.getByRole("textbox", { name: "Per-user usage limit" }).fill("2");
  await fillDateTime(page, dialog, /^Valid from/, "010120300900");
  await fillDateTime(page, dialog, /^Valid until/, "013120302130");
  // 有每人上限的券只給會員，不能公開
  await expect(dialog.getByRole("switch", { name: "Public" })).toBeDisabled();

  const created = await saveCoupon(page, "Create coupon");
  expect(created).toMatchObject({
    applicableOrganizationIds: [await storeIdOf(page.request)],
    code,
    discountType: "fixed",
    isActive: true,
    isPublic: false,
    perUserLimit: 2,
    scope: "order",
    totalLimit: 100,
    validFrom: "2030-01-01T01:00:00.000Z",
    validThrough: "2030-01-31T13:30:00.000Z",
  });
  expect(Number(created.discountValue)).toBe(30);
  expect(Number(created.minSubtotal)).toBe(200);

  await rowOf(page, code).getByRole("button", { name: "Edit coupon" }).click();
  const editing = page.getByRole("dialog", { name: "Edit coupon" });
  await expect(editing.getByRole("textbox", { name: "Code" })).toHaveValue(
    code,
  );
  await chooseOption(page, editing, "Discount type", "Percentage");
  await editing.getByRole("textbox", { name: "Discount value" }).fill("15");
  await editing.getByRole("switch", { name: "Active", exact: true }).uncheck();

  const edited = await saveCoupon(page, "Edit coupon");
  expect(edited).toMatchObject({
    code,
    discountType: "percentage",
    isActive: false,
    perUserLimit: 2,
    totalLimit: 100,
    validThrough: created.validThrough,
  });
  expect(Number(edited.discountValue)).toBe(15);
  await expect(rowOf(page, code)).toContainText("15%");

  await rowOf(page, code)
    .getByRole("button", { name: "Delete coupon" })
    .click();
  await confirmDialog(page, "Delete coupon");
  await expect(rowOf(page, code)).toHaveCount(0);
});

test("keeps what someone else changed while the coupon was being edited", async ({
  page,
}) => {
  const code = newCode();
  const { id } = await createCoupon(page.request, { code, totalLimit: 100 });
  await openCoupons(page, code);
  await rowOf(page, code).getByRole("button", { name: "Edit coupon" }).click();
  const editing = page.getByRole("dialog", { name: "Edit coupon" });
  await expect(editing.getByRole("textbox", { name: "Code" })).toHaveValue(
    code,
  );

  const response = await page.request.patch(`${COUPONS_URL}/${id}`, {
    data: { isActive: false },
  });
  expect(response.ok(), await response.text()).toBe(true);
  await editing.getByRole("textbox", { name: "Total usage limit" }).fill("50");

  expect(await saveCoupon(page, "Edit coupon")).toMatchObject({
    isActive: false,
    totalLimit: 50,
  });
});

test("creates a coupon for specific items only", async ({ page }) => {
  const code = newCode();
  const dialog = await openCouponForm(page, code);
  await chooseOption(page, dialog, "Scope", "Specific items");

  await test.step("asks for a section or an item", async () => {
    await dialog.getByRole("button", { name: "Confirm" }).click();
    await expect(
      dialog.getByRole("combobox", { name: "Applicable items" }),
    ).toHaveAttribute("aria-invalid", "true");
  });

  await chooseOption(page, dialog, "Applicable items", "Cookie");
  await dialog
    .getByRole("textbox", { name: "Max discounted servings per order" })
    .fill("1");
  await dialog.getByRole("switch", { name: "Active", exact: true }).uncheck();

  const created = await saveCoupon(page, "Create coupon");
  expect(created).toMatchObject({
    maxDiscountedQuantity: 1,
    scope: "item",
  });
  expect(created.menuItemIds).toHaveLength(1);
  await expect(rowOf(page, code)).toContainText("Specific items");
});

test("creates a coupon that members buy with Cat Treats", async ({ page }) => {
  const code = newCode();
  const dialog = await openCouponForm(page, code);
  await dialog.getByRole("textbox", { name: "Cat Treat cost" }).fill("25");
  await dialog.getByRole("textbox", { name: "Code" }).focus();
  for (const name of ["Claimable", "Public", "First purchase only"])
    await expect(dialog.getByRole("switch", { name })).toBeDisabled();
  await expect(
    dialog.getByRole("combobox", { name: "Auto issue" }),
  ).toBeDisabled();

  expect(await saveCoupon(page, "Create coupon")).toMatchObject({
    isClaimable: false,
    isPublic: false,
    issueTrigger: null,
    pointsCost: 25,
  });
});

for (const { label, minSpend, trigger } of [
  { label: "Signup gift", trigger: "signup" },
  { label: "Birthday coupon", trigger: "birthday" },
  { label: "Spend reward", minSpend: 500, trigger: "spend" },
])
  test(`creates a coupon issued as a ${label.toLowerCase()}`, async ({
    page,
  }) => {
    const code = newCode();
    const dialog = await openCouponForm(page, code);
    await chooseOption(page, dialog, "Auto issue", label);
    if (minSpend)
      await dialog
        .getByRole("textbox", { name: "Spend threshold" })
        .fill(String(minSpend));
    // 停用著存，才不會發給其他測試的會員
    await dialog.getByRole("switch", { name: "Active", exact: true }).uncheck();

    const created = await saveCoupon(page, "Create coupon");
    expect(created).toMatchObject({ isActive: false, issueTrigger: trigger });
    expect(created.issueMinSpend && Number(created.issueMinSpend)).toBe(
      minSpend ?? null,
    );
  });

test("creates a claimable coupon for a member's first purchase", async ({
  page,
}) => {
  const code = newCode();
  const dialog = await openCouponForm(page, code);
  await dialog.getByRole("switch", { name: "Claimable" }).check();
  await dialog.getByRole("switch", { name: "First purchase only" }).check();
  await dialog.getByRole("switch", { name: "Active", exact: true }).uncheck();

  expect(await saveCoupon(page, "Create coupon")).toMatchObject({
    isActive: false,
    isClaimable: true,
    newCustomerOnly: true,
  });
});

test("deletes several coupons at once", async ({ page }) => {
  const prefix = newCode();
  const codes = [`${prefix}-A`, `${prefix}-B`, `${prefix}-C`];
  for (const code of codes) await createCoupon(page.request, { code });

  await openCoupons(page, prefix);
  await page.getByRole("button", { name: "Batch Delete Coupons" }).click();
  for (const code of codes.slice(0, 2))
    await rowOf(page, code).getByRole("checkbox").check();
  await page
    .getByRole("button", { name: "Delete Selected Coupons (2)" })
    .click();
  await confirmDialog(page, "Delete Selected Coupons (2)");

  await expect(rowOf(page, codes[2])).toBeVisible();
  for (const code of codes.slice(0, 2))
    await expect(rowOf(page, code)).toHaveCount(0);
});

const grantCoupon = async (page: Page, code: string, email: string) => {
  await openCoupons(page, code);
  await rowOf(page, code).getByRole("button", { name: "Grant coupon" }).click();
  await page
    .getByRole("dialog", { name: "Grant coupon" })
    .getByRole("textbox", { name: "Member email" })
    .fill(email);
  await confirmDialog(page, "Grant coupon");
  await expect(
    page.getByText(`Coupon ${code} granted to ${email}`),
  ).toBeVisible();
};

test("grants a coupon to a member and shows when it is used", async ({
  page,
  playwright,
}) => {
  test.slow();

  const code = newCode();
  const { id } = await createCoupon(page.request, { code });
  const customer = await registerCustomer(playwright);
  await grantCoupon(page, code, customer.email);

  await rowOf(page, code).getByRole("link", { name: "Recipients" }).click();
  await page.waitForURL(`**/coupons/${id}?**`);
  const recipient = rowOf(page, customer.email);
  await expect(recipient).toContainText("Granted");
  await expect(recipient).toContainText("Unused");

  await createCashOrder(playwright, "E2E", {
    discountCode: code,
    member: customer.request,
  });
  await customer.request.dispose();

  await page.reload();
  await expect(recipient).toContainText("Used");
  await expect(recipient).not.toContainText("Unused");
});

test.describe("as a store admin", () => {
  test.use({ storageState: storageStateOf("ADMIN") });

  test("grants only the coupons of its own store", async ({
    page,
    playwright,
  }) => {
    const prefix = newCode();
    const own = `${prefix}-OWN`;
    const shared = `${prefix}-ALL`;
    const platformAdmin = await playwright.request.newContext({
      storageState: storageStateOf("PLATFORM_ADMIN"),
    });
    await createCoupon(platformAdmin, {
      applicableOrganizationIds: [await storeIdOf(platformAdmin)],
      code: own,
    });
    await createCoupon(platformAdmin, { code: shared });
    await platformAdmin.dispose();
    const customer = await registerCustomer(playwright);

    await openCoupons(page, prefix);
    await expect(rowOf(page, shared)).toBeVisible();
    await expect(
      rowOf(page, shared).getByRole("button", { name: "Grant coupon" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Create coupon" }),
    ).toHaveCount(0);

    await grantCoupon(page, own, customer.email);
    const wallet = await customer.request.get(`${STORE_URL}/coupons/mine`);
    expect(await wallet.text()).toContain(own);
    await customer.request.dispose();
  });
});

test("only shows the coupons the system creates, without editing or granting them", async ({
  catalog,
  page,
  platformAdmin,
  playwright,
}) => {
  test.slow();

  // 消費滿 40 點升級，系統才會建立會員升級禮
  await listItem(platformAdmin, catalog.itemId, "1000");
  const customer = await registerCustomer(playwright);
  const { id: orderId } = await createCashOrder(playwright, "E2E", {
    itemNames: [catalog.name],
    member: customer.request,
  });
  await customer.request.dispose();
  await moveOrderTo(playwright, orderId, "OrderProcessing");
  const couponOf = async (code: string) =>
    (
      await getJson<CouponListResponse>(
        platformAdmin,
        `${COUPONS_URL}?${new URLSearchParams({ quickFilterValue: code })}`,
      )
    ).data.find((coupon) => coupon.code === code);

  for (const [code, issueTrigger] of [
    ["FREEDRINK", "memberTier"],
    // biru-api 的 scripts/seed-e2e.ts 建立，平常要兌換預購券才會有
    ["OWNCUP5", "ownCup"],
    [await createPartnerCode(platformAdmin), "partner"],
  ]) {
    await expect.poll(() => couponOf(code)).toMatchObject({ issueTrigger });
    const id = (await couponOf(code))?.id;

    await openCoupons(page, code);
    const row = rowOf(page, code);
    await expect(row.getByRole("link", { name: "Recipients" })).toBeVisible();
    for (const action of ["Edit coupon", "Grant coupon"])
      await expect(row.getByRole("button", { name: action })).toHaveCount(0);

    const edited = await platformAdmin.patch(`${COUPONS_URL}/${id}`, {
      data: { discountValue: 1 },
    });
    expect(edited.status()).toBe(400);
    const granted = await platformAdmin.post(`${COUPONS_URL}/${id}/grant`, {
      data: { email: customer.email },
    });
    expect(granted.status()).toBe(400);
  }

  const code = newCode();
  await createCoupon(platformAdmin, { code });
  await openCoupons(page, code);
  for (const action of ["Edit coupon", "Grant coupon"])
    await expect(
      rowOf(page, code).getByRole("button", { name: action }),
    ).toBeVisible();
});
