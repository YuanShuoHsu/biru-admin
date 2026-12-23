import { expect } from "@playwright/test";

import type { StoreCatalogItemListResponse } from "@/types/catalog";

import { postAuth } from "./accounts";
import { API_URL, getJson } from "./catalogItems";
import { createIngredient, createRecipe } from "./ingredients";
import { json } from "./staff";
import { type StoreFixture, test as storeTest } from "./stores";

interface SalesStore extends StoreFixture {
  customerEmail: string;
  orderId: string;
  orderNumber: string;
}

// 含稅 105 元的 Cookie 賣出兩份並付現，一份用 100 公克、成本 10 元的食材
export const test = storeTest.extend<{ salesStore: SalesStore }>({
  salesStore: async ({ playwright, store, storeAdmin }, provide) => {
    const storeUrl = `${API_URL}/api/organizations/${store.slug}`;
    await json(
      await postAuth(storeAdmin, "organization/update", {
        data: { openingHours: "Mo-Su 00:00-00:00" },
        organizationId: store.id,
      }),
    );
    const {
      data: [{ id: catalogItemId }],
    } = await getJson<StoreCatalogItemListResponse>(
      storeAdmin,
      `${storeUrl}/catalog?quickFilterValue=Cookie`,
    );
    const { id: menuItemId } = await json<{ id: string }>(
      await storeAdmin.post(`${storeUrl}/menu-items`, {
        data: { catalogItemId, offer: { price: "105" } },
      }),
    );
    const flour = await createIngredient(storeAdmin, store.slug, "Flour");
    await createRecipe(
      storeAdmin,
      store.slug,
      "Cookie",
      { [flour.id]: "100" },
      { menuItemId },
    );
    await json(
      await storeAdmin.post(`${API_URL}/api/ingredients/${flour.id}/waste`, {
        data: { quantity: "50", wasteReason: "expired" },
      }),
    );

    // 掃 QR code 的點餐資格是 cookie，下單的會員用自己的 context
    const customer = await playwright.request.newContext({
      storageState: await storeAdmin.storageState(),
    });
    const { token } = await getJson<{ token: string }>(
      storeAdmin,
      `${storeUrl}/order-modes/counter/token`,
    );
    const customerEmail = `${store.slug}@e2e.test`;
    const scanned = await customer.get(`${storeUrl}/order-qr`, {
      maxRedirects: 0,
      params: { mode: "counter", modeToken: token },
    });
    expect(scanned.status()).toBe(303);
    const { id: orderId, orderNumber } = await json<{
      id: string;
      orderNumber: string;
    }>(
      await customer.post(`${storeUrl}/orders`, {
        data: {
          customer: {
            email: customerEmail,
            name: "Guest",
            telephone: "+886912345678",
          },
          invoice: { type: "personal" },
          items: [{ addOns: [], menuItemId, modifiers: {}, quantity: 2 }],
          mode: "counter",
          payment: "Cash",
        },
      }),
    );
    await customer.dispose();
    for (const status of [
      "OrderProcessing",
      "OrderPickupAvailable",
      "OrderDelivered",
    ])
      await json(
        await storeAdmin.patch(`${storeUrl}/orders/transitions/${status}`, {
          data: { orderIds: [orderId] },
        }),
      );

    await provide({ ...store, customerEmail, orderId, orderNumber });
  },
});
