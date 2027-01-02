import {
  type APIRequestContext,
  type Locator,
  expect,
  mergeTests,
} from "@playwright/test";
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
  fillDate,
  fillLocalizedText,
  openDialog,
  openFromRow,
  openRowDialog,
  rowOf,
} from "./dialogs";
import { createCashOrder, taipeiDate } from "./orders";
import { json } from "./staff";
import {
  moveStoreOrder,
  openAllDay,
  placeCounterOrder,
  storeUrlOf,
} from "./storeOrders";
import { type StoreFixture, test as storeTest } from "./stores";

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

mergeTests(test, storeTest)(
  "limits a promotion to one store, its off-peak hours and its dates",
  async ({ catalog, page, playwright, store, storeAdmin }) => {
    test.slow();

    const name = newName();
    const sell = async ({ slug }: Pick<StoreFixture, "slug">) => {
      const { id, offer } = await json<{ id: string; offer: { id: string } }>(
        await storeAdmin.post(`${storeUrlOf(slug)}/menu-items`, {
          data: { catalogItemId: catalog.itemId, offer: { price: "100" } },
        }),
      );

      return { menuItemId: id, offerId: offer.id };
    };
    await openAllDay(storeAdmin, store);
    const { menuItemId, offerId } = await sell(store);
    const other = await sell({ slug: "e2e-store" });
    const priceAt = async (slug: string, menuItemId: string) => {
      const { id } = await placeCounterOrder(playwright, storeAdmin, slug, {
        email: "guest@e2e.test",
        menuItemId,
      });
      // 還有沒完成的訂單，門市不能停業
      await moveStoreOrder(storeAdmin, slug, id, "OrderCancelled");
      const { items } = await getJson<AdminOrderResponse>(
        storeAdmin,
        `${storeUrlOf(slug)}/orders/${id}`,
      );

      return items[0].unitPrice;
    };
    const hoursOf = (dialog: Locator) =>
      dialog.getByRole("group", { name: /^Hours/ });
    const fillHours = async (dialog: Locator, from: string, to: string) => {
      const times = hoursOf(dialog).getByRole("spinbutton", { name: "Hours" });
      for (const [index, time] of [from, to].entries()) {
        await times.nth(index).click();
        await page.keyboard.type(time);
      }
    };
    const dateDigits = (date: string) => {
      const [year, month, day] = date.split("-");

      return `${month}${day}${year}`;
    };
    const startsOn = taipeiDate(-1);
    const endsOn = taipeiDate(7);
    const offPeakDay = new Date(taipeiDate(2))
      .toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short" })
      .slice(0, 2);

    await page.goto("/en/promotions");
    await test.step("create it for a later weekday", async () => {
      const dialog = await openDialog(page, "Create promotion");
      await fillLocalizedText(dialog, "Promotion name", name);
      await dialog.getByRole("textbox", { name: "Discount value" }).fill("20");
      for (const [field, option] of [
        ["Stores", store.name],
        ["Items", catalog.name],
      ]) {
        await dialog.getByRole("combobox", { name: field }).fill(option);
        await page.getByRole("option", { name: option }).click();
      }
      await hoursOf(dialog)
        .getByRole("button", { exact: true, name: offPeakDay })
        .click();
      await fillHours(dialog, "1400", "1700");
      await fillDate(page, dialog, "Starts", `${dateDigits(startsOn)}0900`);
      await fillDate(page, dialog, "Ends", `${dateDigits(endsOn)}2130`);
      await confirmDialog(page, "Create promotion");

      await expect
        .poll(() => findPromotion(page.request, name))
        .toMatchObject({
          applicableOrganizationIds: [store.id],
          availableHours: `${offPeakDay} 14:00-17:00`,
          catalogItems: [{ id: catalog.itemId }],
          validFrom: new Date(`${startsOn}T09:00:00+08:00`).toISOString(),
          validThrough: new Date(`${endsOn}T21:30:00+08:00`).toISOString(),
        });
      expect(await priceAt(store.slug, menuItemId)).toBe("100");
    });

    await test.step("discounts only that store during the hours", async () => {
      const dialog = await openRowDialog(page, name, "Edit promotion");
      const days = hoursOf(dialog).getByRole("button", {
        name: /^(Mo|Tu|We|Th|Fr|Sa|Su)$/,
        pressed: false,
      });
      while (await days.count()) await days.first().click();
      await fillHours(dialog, "0000", "0000");
      await confirmDialog(page, "Edit promotion");

      await expect
        .poll(() => findPromotion(page.request, name))
        .toMatchObject({
          applicableOrganizationIds: [store.id],
          availableHours: "Mo-Su 00:00-00:00",
        });
      expect(await priceAt(store.slug, menuItemId)).toBe("80");
      expect(await priceAt("e2e-store", other.menuItemId)).toBe("100");
    });

    await test.step("waits for the start date", async () => {
      const dialog = await openRowDialog(page, name, "Edit promotion");
      await fillDate(
        page,
        dialog,
        "Starts",
        `${dateDigits(taipeiDate(1))}0900`,
      );
      await confirmDialog(page, "Edit promotion");

      await expect
        .poll(async () => (await findPromotion(page.request, name))?.validFrom)
        .toBe(new Date(`${taipeiDate(1)}T09:00:00+08:00`).toISOString());
      expect(await priceAt(store.slug, menuItemId)).toBe("100");
    });

    const promotion = await findPromotion(page.request, name);
    await storeAdmin.delete(`${PROMOTIONS_URL}/${promotion?.id}`);
    // 還在販售的品項不能刪，先下架
    await storeAdmin.patch(`${API_URL}/api/offers/${offerId}/availability`, {
      data: { availability: "Discontinued" },
    });
  },
);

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
