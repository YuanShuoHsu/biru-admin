import {
  type APIRequestContext,
  type APIResponse,
  type PlaywrightWorkerArgs,
  expect,
} from "@playwright/test";

import type { OrderStatus } from "../types/orders";

import { storageStateOf } from "./auth";

const API_URL = process.env.NEXT_PUBLIC_NEST_URL ?? "http://localhost:3001";
const STORE_URL = `${API_URL}/api/organizations/e2e-store`;

// 門市在台北；sv-SE 的日期格式就是 YYYY-MM-DD
export const taipeiDate = (days: number) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000).toLocaleDateString(
    "sv-SE",
    {
      timeZone: "Asia/Taipei",
    },
  );

const jsonOf = async <T>(response: APIResponse) => {
  expect(response.ok()).toBe(true);

  return (await response.json()) as T;
};

const newOwner = (playwright: PlaywrightWorkerArgs["playwright"]) =>
  playwright.request.newContext({
    extraHTTPHeaders: { origin: "http://localhost:3002" },
    storageState: storageStateOf("OWNER"),
  });

const menuItemIdOf = async (guest: APIRequestContext, itemName: string) => {
  const { id: organizationId } = await jsonOf<{ id: string }>(
    await guest.get(STORE_URL),
  );
  const { sections } = await jsonOf<{
    sections: { menuItems: { id: string; name: string }[] }[];
  }>(
    await guest.get(
      `${API_URL}/api/organizations/${organizationId}/order-menu?lang=en`,
    ),
  );

  return sections
    .flatMap(({ menuItems }) => menuItems)
    .find(({ name }) => name === itemName)?.id;
};

const twoOf = (guest: APIRequestContext, itemNames = ["Cookie"]) =>
  Promise.all(
    itemNames.map(async (itemName) => ({
      addOns: [],
      menuItemId: await menuItemIdOf(guest, itemName),
      modifiers: {},
      quantity: 2,
    })),
  );

// 客人掃櫃檯 QR code 後的點餐資格是一次性的 cookie，每張訂單用自己的 context
const placeOrder = async (
  guest: APIRequestContext,
  modeToken: string,
  customerName: string,
  { discountCode, itemNames }: { discountCode?: string; itemNames?: string[] },
) => {
  const scanned = await guest.get(
    `${STORE_URL}/order-qr?${new URLSearchParams({ mode: "counter", modeToken })}`,
    { maxRedirects: 0 },
  );
  expect(scanned.status()).toBe(303);

  return jsonOf<{ id: string; orderNumber: string }>(
    await guest.post(`${STORE_URL}/orders`, {
      data: {
        customer: { name: customerName, telephone: "+886912345678" },
        discountCode,
        invoice: { type: "personal" },
        items: await twoOf(guest, itemNames),
        mode: "counter",
        payment: "Cash",
      },
    }),
  );
};

// 線上預訂 Cookie 兩份，共 TWD 100，用街口支付、還沒付款
export const createPickupOrder = async (
  guest: APIRequestContext,
  customerName: string,
  date: string,
) =>
  jsonOf<{ accessToken: string; id: string; orderNumber: string }>(
    await guest.post(`${STORE_URL}/orders`, {
      data: {
        customer: {
          email: "guest@e2e.test",
          name: customerName,
          telephone: "+886912345678",
        },
        invoice: { type: "personal" },
        items: await twoOf(guest),
        mode: "pickup",
        payment: "Jkopay",
        pickupTime: `${date}T12:30:00+08:00`,
      },
    }),
  );

// 種子菜單的 Cookie 兩份，共 TWD 100，付現未付款
export const createCashOrder = async (
  playwright: PlaywrightWorkerArgs["playwright"],
  customerName: string,
  {
    discountCode,
    itemNames,
    member,
  }: {
    discountCode?: string;
    itemNames?: string[];
    member?: APIRequestContext;
  } = {},
) => {
  const owner = await newOwner(playwright);
  const guest = await playwright.request.newContext({
    storageState: await member?.storageState(),
  });

  try {
    const { token } = await jsonOf<{ token: string }>(
      await owner.get(`${STORE_URL}/order-modes/counter/token`),
    );

    return await placeOrder(guest, token, customerName, {
      discountCode,
      itemNames,
    });
  } finally {
    await guest.dispose();
    await owner.dispose();
  }
};

export const moveOrderTo = async (
  playwright: PlaywrightWorkerArgs["playwright"],
  orderId: string,
  status: OrderStatus,
) => {
  const owner = await newOwner(playwright);
  const response = await owner.patch(
    `${STORE_URL}/orders/transitions/${status}`,
    { data: { orderIds: [orderId] } },
  );
  expect(response.ok()).toBe(true);
  await owner.dispose();
};
