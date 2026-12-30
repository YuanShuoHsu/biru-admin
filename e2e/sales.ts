import { API_URL } from "./catalogItems";
import { createIngredient, createRecipe } from "./ingredients";
import { json } from "./staff";
import {
  listCookie,
  moveStoreOrder,
  openAllDay,
  placeCounterOrder,
} from "./storeOrders";
import { type StoreFixture, test as storeTest } from "./stores";

interface SalesStore extends StoreFixture {
  customerEmail: string;
  orderId: string;
  orderNumber: string;
}

// 含稅 105 元的 Cookie 賣出兩份並付現，一份用 100 公克、成本 10 元的食材
export const test = storeTest.extend<{ salesStore: SalesStore }>({
  salesStore: async ({ playwright, store, storeAdmin }, provide) => {
    await openAllDay(storeAdmin, store);
    const { menuItemId } = await listCookie(storeAdmin, store.slug, "105");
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

    const customerEmail = `${store.slug}@e2e.test`;
    const { id: orderId, orderNumber } = await placeCounterOrder(
      playwright,
      storeAdmin,
      store.slug,
      { email: customerEmail, menuItemId },
    );
    await moveStoreOrder(
      storeAdmin,
      store.slug,
      orderId,
      "OrderProcessing",
      "OrderPickupAvailable",
      "OrderDelivered",
    );

    await provide({ ...store, customerEmail, orderId, orderNumber });
  },
});
