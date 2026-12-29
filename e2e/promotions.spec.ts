import { type APIRequestContext, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

import type { AdminOrderResponse } from "@/types/orders";
import type {
  CreatePromotionDto,
  Promotion,
  PromotionListResponse,
} from "@/types/promotions";

import { storageStateOf } from "./auth";
import { API_URL, STORE_URL, getJson, listItem, test } from "./catalogItems";
import {
  confirmDialog,
  fillLocalizedText,
  openDialog,
  openFromRow,
  openRowDialog,
  rowOf,
} from "./dialogs";
import { createCashOrder } from "./orders";
import { json } from "./staff";

const PROMOTIONS_URL = `${API_URL}/api/promotions`;

const newName = () => `E2E promo ${randomUUID().slice(0, 8)}`;

const findPromotion = async (request: APIRequestContext, name: string) => {
  const { data } = await getJson<PromotionListResponse>(
    request,
    PROMOTIONS_URL,
  );

  return data.find((promotion) => promotion.name.en === name);
};

test.describe("as a platform admin", () => {
  test.use({ storageState: storageStateOf("PLATFORM_ADMIN") });

  test("creates a promotion that lowers the price of an order, then turns it off and deletes it", async ({
    browser,
    catalog,
    page,
    platformAdmin,
    playwright,
  }) => {
    test.slow();

    const name = newName();
    const priceOf = async (customerName: string) => {
      const { id } = await createCashOrder(playwright, customerName, {
        itemNames: [catalog.name],
      });

      return (
        await getJson<AdminOrderResponse>(
          platformAdmin,
          `${STORE_URL}/orders/${id}`,
        )
      ).items[0];
    };
    await listItem(platformAdmin, catalog.itemId);

    await page.goto("/en/promotions");
    await test.step("create", async () => {
      const dialog = await openDialog(page, "Create promotion");
      await fillLocalizedText(dialog, "Promotion name", name);
      await dialog.getByRole("textbox", { name: "Discount value" }).fill("20");
      await dialog.getByRole("button", { name: "Confirm" }).click();
      await expect(
        dialog.getByText("Select at least one category or item"),
      ).toHaveCount(2);

      await dialog
        .getByRole("combobox", { name: "Categories" })
        .fill(catalog.name);
      await page.getByRole("option", { name: catalog.name }).click();
      await expect(
        dialog.getByText("Select at least one category or item"),
      ).toHaveCount(0);
      await confirmDialog(page, "Create promotion");

      await expect(rowOf(page, name)).toBeVisible();
      await expect
        .poll(() => findPromotion(page.request, name))
        .toMatchObject({
          applicableOrganizationIds: null,
          availableHours: null,
          catalogItems: [],
          catalogSections: [{ id: catalog.sectionId }],
          discountType: "percentage",
          discountValue: "20.00",
          isActive: true,
          isMemberOnly: false,
        });
    });

    await test.step("shows the discount on the order", async () => {
      const customerName = newName();
      expect(await priceOf(customerName)).toMatchObject({
        promotions: [{ discount: "20.00", promotionName: name }],
        unitPrice: "80",
      });

      const context = await browser.newContext({
        storageState: storageStateOf("MEMBER"),
      });
      const orders = await context.newPage();
      await orders.goto(
        `/en/orders/list?${new URLSearchParams({ quickFilterValue: customerName })}`,
      );
      const detail = await openFromRow(
        orders,
        orders.getByRole("row").filter({ hasText: customerName }),
        "View order details",
      );
      await expect(detail.getByText(`${name}: NT$20 off each`)).toBeVisible();
      await context.close();
    });

    await test.step("counts the paid order in the promotion report", async () => {
      const { id } = await createCashOrder(playwright, newName(), {
        itemNames: [catalog.name],
      });
      await json(
        await platformAdmin.patch(
          `${STORE_URL}/orders/transitions/OrderProcessing`,
          { data: { orderIds: [id] } },
        ),
      );

      const context = await browser.newContext({
        storageState: storageStateOf("OWNER"),
      });
      const reports = await context.newPage();
      await reports.goto(
        `/en/reports?${new URLSearchParams({ organization: "e2e-store", tab: "promotions" })}`,
      );
      // 兩份各折 20 元，還沒付款的那張訂單不算
      await expect(rowOf(reports, name)).toContainText("NT$40");
      await expect(
        reports.getByRole("heading", { name: "Quiet hours" }),
      ).toBeVisible();
      await context.close();
    });

    await test.step("limit it to members", async () => {
      const dialog = await openRowDialog(page, name, "Edit promotion");
      await dialog.getByRole("switch", { name: "Members only" }).click();
      await confirmDialog(page, "Edit promotion");
      await expect
        .poll(() => findPromotion(page.request, name))
        .toMatchObject({ isActive: true, isMemberOnly: true });

      expect(await priceOf(newName())).toMatchObject({
        promotions: null,
        unitPrice: "100",
      });
    });

    await test.step("turn it off", async () => {
      const dialog = await openRowDialog(page, name, "Edit promotion");
      await dialog.getByRole("switch", { name: "Active" }).click();
      await confirmDialog(page, "Edit promotion");
      await expect
        .poll(() => findPromotion(page.request, name))
        .toMatchObject({ isActive: false, isMemberOnly: true });
    });

    await test.step("delete", async () => {
      await openRowDialog(page, name, "Delete promotion");
      await confirmDialog(page, "Delete promotion");

      await expect(rowOf(page, name)).toBeHidden();
      expect(await findPromotion(page.request, name)).toBeUndefined();
    });
  });
});

test.describe("as a store owner", () => {
  test.use({ storageState: storageStateOf("OWNER") });

  test("sees the promotions of the store without being able to change them", async ({
    catalog,
    page,
    platformAdmin,
  }) => {
    const name = newName();
    const response = await platformAdmin.post(PROMOTIONS_URL, {
      data: {
        availableHours: "Mo-Fr 14:00-17:00",
        catalogItemIds: [catalog.itemId],
        discountType: "fixed",
        discountValue: 10,
        name: Object.fromEntries(
          ["zh-TW", "zh-CN", "en", "ja", "ko"].map((language) => [
            language,
            name,
          ]),
        ),
      } satisfies CreatePromotionDto,
    });
    expect(response.ok(), await response.text()).toBe(true);
    const { id } = (await response.json()) as Promotion;

    await page.goto("/en/promotions");
    await expect(rowOf(page, name)).toBeVisible();
    await expect(
      page.getByText(
        "Promotions that apply to this store. The brand admin manages them.",
      ),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Create promotion" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Edit promotion" }),
    ).toHaveCount(0);

    expect(
      (await page.request.delete(`${PROMOTIONS_URL}/${id}`)).status(),
    ).toBe(403);
    expect((await platformAdmin.delete(`${PROMOTIONS_URL}/${id}`)).ok()).toBe(
      true,
    );
  });
});
