import { expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

import type { OrderRefund } from "@/types/orders";
import type { PrepaidPlan, PrepaidReport } from "@/types/prepaid";

import { storageStateOf } from "./auth";
import { API_URL, listItem, localized, test } from "./catalogItems";
import {
  confirmDialog,
  fillLocalizedText,
  openFromRow,
  openRowDialog,
  rowOf,
} from "./dialogs";
import { json } from "./staff";

const PLANS_URL = `${API_URL}/api/prepaid-plans`;

test.describe("as a platform admin", () => {
  test.use({ storageState: storageStateOf("PLATFORM_ADMIN") });

  test("creates a voucher plan, then edits and deletes it", async ({
    page,
  }) => {
    test.slow();

    const name = `E2E plan ${randomUUID().slice(0, 8)}`;
    const findPlan = async () => {
      const response = await page.request.get(PLANS_URL);
      const { data } = (await response.json()) as { data: PrepaidPlan[] };

      return data.find((plan) => plan.name.en === name);
    };

    await page.goto("/en/prepaid/plans");
    await test.step("create", async () => {
      const dialog = page.getByRole("dialog", { name: "Create plan" });
      // 水合前按下去不會有反應
      await expect(async () => {
        if (!(await dialog.isVisible()))
          await page
            .getByRole("button", { name: "Create plan" })
            .click({ timeout: 1_000 });
        await expect(dialog).toBeVisible({ timeout: 1_000 });
      }).toPass();
      await dialog.getByRole("combobox", { name: "Item" }).fill("Latte");
      await page.getByRole("option", { name: "Latte", exact: true }).click();
      await fillLocalizedText(dialog, "Plan name", name);
      await dialog
        .getByRole("textbox", { name: "Price per voucher" })
        .fill("90");
      await expect(
        dialog.getByText("below the item’s suggested price of NT$120"),
      ).toBeVisible();
      await confirmDialog(page, "Create plan");

      await expect(rowOf(page, name)).toBeVisible();
      await expect.poll(findPlan).toMatchObject({
        catalogItem: { name: { en: "Latte" } },
        giftQuantity: 1,
        isActive: true,
        paidQuantity: 5,
        unitPrice: "90.00",
      });
    });

    await test.step("change the vouchers and the price", async () => {
      const dialog = await openRowDialog(page, name, "Edit plan");
      await dialog.getByRole("textbox", { name: "Paid vouchers" }).fill("10");
      await dialog.getByRole("textbox", { name: "Free vouchers" }).fill("3");
      await dialog
        .getByRole("textbox", { name: "Price per voucher" })
        .fill("110");
      await confirmDialog(page, "Edit plan");

      await expect.poll(findPlan).toMatchObject({
        giftQuantity: 3,
        isActive: true,
        paidQuantity: 10,
        unitPrice: "110.00",
      });
    });

    await test.step("stop selling", async () => {
      await rowOf(page, name)
        .getByRole("button", { name: "Edit plan" })
        .click();
      const dialog = page.getByRole("dialog", { name: "Edit plan" });
      await expect(
        dialog.getByRole("combobox", { name: "Item" }),
      ).toBeDisabled();
      await dialog.getByRole("switch", { name: "On sale" }).click();
      await confirmDialog(page, "Edit plan");

      await expect.poll(findPlan).toMatchObject({ isActive: false });
    });

    await test.step("delete", async () => {
      await rowOf(page, name)
        .getByRole("button", { name: "Delete plan" })
        .click();
      await confirmDialog(page, "Delete plan");

      await expect(rowOf(page, name)).toBeHidden();
      expect(await findPlan()).toBeUndefined();
    });
  });

  test("marks the plan of an item the brand discontinued", async ({
    catalog: { itemId, name },
    page,
    platformAdmin,
  }) => {
    await listItem(platformAdmin, itemId);
    const { id } = await json<PrepaidPlan>(
      await platformAdmin.post(PLANS_URL, {
        data: {
          catalogItemId: itemId,
          giftQuantity: 1,
          isActive: true,
          name: localized(name),
          paidQuantity: 5,
          unitPrice: 100,
        },
      }),
    );
    const expectStatus = async (status: string) => {
      await page.goto("/en/prepaid/plans");
      await rowOf(page, name)
        .getByRole("gridcell", { name, exact: true })
        .first()
        .click();
      // 狀態在右邊，窄螢幕要捲過去才會畫出來
      await page.keyboard.press("End");
      await expect(
        page.locator(`[data-id="${id}"] [data-field="isActive"]`),
      ).toHaveText(status);
    };

    await expectStatus("On sale");

    await json(
      await platformAdmin.patch(`${API_URL}/api/catalog/items/${itemId}`, {
        data: { discontinued: true },
      }),
    );
    await expectStatus("Item discontinued");

    await platformAdmin.delete(`${PLANS_URL}/${id}`);
  });

  test("reads the unused vouchers from the monthly report", async ({
    page,
  }) => {
    await page.goto("/en/prepaid/reports");

    const response = await page.request.get(`${API_URL}/api/prepaid-reports`, {
      params: {
        month: new Date()
          .toLocaleDateString("sv", { timeZone: "Asia/Taipei" })
          .slice(0, 7),
      },
    });
    const { total } = (await response.json()) as PrepaidReport;
    expect(total.outstandingQuantity).toBeGreaterThan(0);
    await expect(
      page
        .getByText(
          `${total.outstandingQuantity.toLocaleString("en")} vouchers, NT$${total.outstandingAmount.toLocaleString("en")}`,
        )
        .last(),
    ).toBeVisible();

    // 其他測試也會開店，門市多到要分頁
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await page
      .getByPlaceholder("Please enter your search keywords")
      .fill("E2E Store");
    await expect(rowOf(page, "E2E Store")).toBeVisible();
  });
  test("chooses the store that issues voucher invoices", async ({ page }) => {
    // 前台與其他測試都要能買券，所以不真的改設定
    await page.route(`${API_URL}/api/prepaid-settings`, (route) =>
      route.request().method() === "PATCH"
        ? route.fulfill({
            json: { canSell: false, invoiceOrganizationId: null },
          })
        : route.fallback(),
    );
    await page.goto("/en/prepaid/plans");

    const store = page.getByRole("combobox", {
      name: "Store that issues invoices",
    });
    await expect(store).toHaveText("E2E Store");
    const notOnSale = page.getByRole("option", { name: "Not on sale" });
    await expect(async () => {
      if (!(await notOnSale.isVisible())) await store.click({ timeout: 1_000 });
      await expect(notOnSale).toBeVisible({ timeout: 1_000 });
    }).toPass();
    const [request] = await Promise.all([
      page.waitForRequest((request) => request.method() === "PATCH"),
      notOnSale.click(),
    ]);

    expect(request.postDataJSON()).toEqual({ invoiceOrganizationId: null });
    await expect(
      page.getByText("Until then, vouchers are not on sale."),
    ).toBeVisible();
  });

  test("finds a member's vouchers and previews the refund", async ({
    page,
  }) => {
    await page.goto(
      `/en/prepaid/purchases?${new URLSearchParams({ quickFilterValue: "E2EPREPAID" })}`,
    );

    const row = page.getByRole("row", { name: "Latte prepaid 5 + 1" });
    await row.getByRole("button", { name: "Voucher details" }).click();
    const tickets = page.getByRole("dialog", { name: "Voucher details" });
    await expect(tickets.getByText("No. E2E00050")).toBeVisible();
    await tickets.getByRole("button", { name: "Close" }).last().click();
    await expect(tickets).toBeHidden();

    await row.getByRole("button", { name: "Refund vouchers" }).click();
    const refund = page.getByRole("dialog", { name: "Refund vouchers" });
    const set = refund.getByRole("checkbox", {
      name: /^Set 1: 25 vouchers, .*NT\$3,000/,
    });
    await expect(set).toBeVisible();
    // 退款會真的呼叫綠界，只確認沒選組數與原因時送不出去
    await refund.getByRole("button", { name: "Confirm" }).click();
    await expect(
      refund.getByText("Please choose at least one set."),
    ).toBeVisible();
    await set.check();
    await expect(refund.getByText("Refund amount (25 vouchers)")).toBeVisible();
    await expect(
      refund.getByRole("combobox", { name: "Refund reason" }),
    ).toHaveAttribute("aria-invalid", "true");
    await refund.getByRole("button", { name: "Cancel" }).click();
    await expect(refund).toBeHidden();
  });

  test("refunds a member's unused vouchers and says what to pay back in person", async ({
    page,
  }) => {
    const refundOf = (
      fields: Pick<OrderRefund, "amount" | "channel" | "id">,
    ): OrderRefund => ({
      allowanceNo: null,
      createdAt: new Date().toISOString(),
      invoiceAction: "voided",
      invoiceConsentedAt: null,
      invoiceError: null,
      invoiceRetryAt: null,
      items: null,
      operatorDeleted: false,
      operatorEmail: null,
      operatorName: null,
      reason: null,
      reasonCode: "customerCancelled",
      scope: "full",
      status: "settled",
      ...fields,
    });
    // 種子資料的預購沒有發票
    await page.route(
      /\/prepaid-purchases\/[^/]+\/refunds\/preview/,
      async (route) => {
        const response = await route.fetch();
        await route.fulfill({
          json: { ...(await response.json()), requiresBuyerConsent: true },
          response,
        });
      },
    );
    // 種子資料只有這一筆預購，其他測試也要用，所以不真的退
    await page.route(/\/prepaid-purchases\/[^/]+\/refunds$/, (route) =>
      route.fulfill({
        json: [
          refundOf({ amount: "2880.00", channel: "ecpay", id: "ecpay" }),
          refundOf({ amount: "120.00", channel: "manual", id: "manual" }),
        ],
        status: 201,
      }),
    );
    await page.goto(
      `/en/prepaid/purchases?${new URLSearchParams({ quickFilterValue: "E2EPREPAID" })}`,
    );

    const refund = await openFromRow(
      page,
      page.getByRole("row", { name: "Latte prepaid 5 + 1" }),
      "Refund vouchers",
    );
    await refund.getByRole("checkbox", { name: /^Set 2:/ }).check();
    await expect(refund.getByText("Refund amount (25 vouchers)")).toBeVisible();
    await refund.getByRole("combobox", { name: "Refund reason" }).click();
    await page
      .getByRole("option", { exact: true, name: "Customer cancelled" })
      .click();
    await refund.getByRole("textbox", { name: "Note" }).fill("Moving away");
    await refund
      .getByRole("checkbox", {
        name: "The customer agreed to void this invoice or issue a credit note",
      })
      .check();
    const [request] = await Promise.all([
      page.waitForRequest(
        (request) =>
          request.method() === "POST" && request.url().endsWith("/refunds"),
      ),
      confirmDialog(page, "Refund vouchers"),
    ]);

    expect(request.postDataJSON()).toEqual({
      buyerConsented: true,
      reason: "Moving away",
      reasonCode: "customerCancelled",
      setNumbers: [2],
    });
    await expect(page.getByText(/^Refunded NT\$2,880 to /)).toBeVisible();
    await expect(
      page.getByText(/^Return NT\$120 to .* yourself/),
    ).toBeVisible();
  });
});

test.describe("as store staff", () => {
  test.use({ storageState: storageStateOf("MEMBER") });

  test("only views the vouchers used at the store", async ({ page }) => {
    await page.goto("/en/orders/prepaid");

    await expect(
      page.getByText("Ask a platform admin to refund vouchers."),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Refund vouchers" }),
    ).toHaveCount(0);
  });
});
