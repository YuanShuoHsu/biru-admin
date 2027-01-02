import {
  type APIRequestContext,
  type PlaywrightWorkerArgs,
  expect,
} from "@playwright/test";

import type { StoreCatalogItemListResponse } from "@/types/catalog";
import type { OrderStatus } from "@/types/orders";

import { postAuth } from "./accounts";
import { API_URL, getJson } from "./catalogItems";
import { json } from "./staff";
import type { StoreFixture } from "./stores";

export interface StoreOrder {
  accessToken: string;
  id: string;
  orderNumber: string;
}

export const storeUrlOf = (slug: string) =>
  `${API_URL}/api/organizations/${slug}`;

export const openAllDay = async (
  storeAdmin: APIRequestContext,
  { id }: StoreFixture,
) =>
  json(
    await postAuth(storeAdmin, "organization/update", {
      data: { openingHours: "Mo-Su 00:00-00:00" },
      organizationId: id,
    }),
  );

export const listCookie = async (
  storeAdmin: APIRequestContext,
  slug: string,
  price: string,
) => {
  const {
    data: [{ id: catalogItemId }],
  } = await getJson<StoreCatalogItemListResponse>(
    storeAdmin,
    `${storeUrlOf(slug)}/catalog?quickFilterValue=Cookie`,
  );
  const { id, offer } = await json<{ id: string; offer: { id: string } }>(
    await storeAdmin.post(`${storeUrlOf(slug)}/menu-items`, {
      data: { catalogItemId, offer: { price } },
    }),
  );

  return { menuItemId: id, offerId: offer.id };
};

export const placeCounterOrder = async (
  playwright: PlaywrightWorkerArgs["playwright"],
  storeAdmin: APIRequestContext,
  slug: string,
  {
    addOns = [],
    discountCode,
    email,
    member = storeAdmin,
    menuItemId,
  }: {
    addOns?: { comboGroupId?: string; menuItemId: string }[];
    discountCode?: string;
    email: string;
    member?: APIRequestContext;
    menuItemId: string;
  },
) => {
  // 掃 QR code 的點餐資格是 cookie，下單的會員用自己的 context
  const customer = await playwright.request.newContext({
    storageState: await member.storageState(),
  });
  const { token } = await getJson<{ token: string }>(
    storeAdmin,
    `${storeUrlOf(slug)}/order-modes/counter/token`,
  );
  const scanned = await customer.get(`${storeUrlOf(slug)}/order-qr`, {
    maxRedirects: 0,
    params: { mode: "counter", modeToken: token },
  });
  expect(scanned.status()).toBe(303);
  const placed = await json<StoreOrder>(
    await customer.post(`${storeUrlOf(slug)}/orders`, {
      data: {
        customer: { email, name: "Guest", telephone: "+886912345678" },
        discountCode,
        invoice: { type: "personal" },
        items: [
          {
            addOns: addOns.map((addOn) => ({ ...addOn, modifiers: {} })),
            menuItemId,
            modifiers: {},
            quantity: 2,
          },
        ],
        mode: "counter",
        payment: "Cash",
      },
    }),
  );
  await customer.dispose();

  return placed;
};

export const moveStoreOrder = async (
  storeAdmin: APIRequestContext,
  slug: string,
  orderId: string,
  ...statuses: OrderStatus[]
) => {
  for (const status of statuses)
    await json(
      await storeAdmin.patch(
        `${storeUrlOf(slug)}/orders/transitions/${status}`,
        { data: { orderIds: [orderId] } },
      ),
    );
};

// 門市要先設成直營或加盟，線上付款才收得到
export const allowOnlinePayment = async (
  storeAdmin: APIRequestContext,
  { id }: StoreFixture,
) =>
  json(
    await storeAdmin.put(`${storeUrlOf(id)}/operating-type`, {
      data: { operatingType: "direct" },
    }),
  );

export const placePickupOrder = async (
  guest: APIRequestContext,
  slug: string,
  {
    date,
    menuItemId,
    name,
    payment,
  }: {
    date: string;
    menuItemId: string;
    name: string;
    payment: "Credit" | "Jkopay";
  },
) =>
  json<StoreOrder>(
    await guest.post(`${storeUrlOf(slug)}/orders`, {
      data: {
        customer: {
          email: "guest@e2e.test",
          name,
          telephone: "+886912345678",
        },
        invoice: { type: "personal" },
        items: [{ addOns: [], menuItemId, modifiers: {}, quantity: 2 }],
        mode: "pickup",
        payment,
        pickupTime: `${date}T12:30:00+08:00`,
      },
    }),
  );
