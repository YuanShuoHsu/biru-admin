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

const jsonOf = async <T>(response: APIResponse) => {
  expect(response.ok()).toBe(true);

  return (await response.json()) as T;
};

const newOwner = (playwright: PlaywrightWorkerArgs["playwright"]) =>
  playwright.request.newContext({
    extraHTTPHeaders: { origin: "http://localhost:3002" },
    storageState: storageStateOf("OWNER"),
  });

// 客人掃櫃檯 QR code 後的點餐資格是一次性的 cookie，每張訂單用自己的 context
const placeOrder = async (
  guest: APIRequestContext,
  modeToken: string,
  customerName: string,
  discountCode?: string,
) => {
  const scanned = await guest.get(
    `${STORE_URL}/order-qr?${new URLSearchParams({ mode: "counter", modeToken })}`,
    { maxRedirects: 0 },
  );
  expect(scanned.status()).toBe(303);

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
  const cookie = sections
    .flatMap(({ menuItems }) => menuItems)
    .find(({ name }) => name === "Cookie");

  return jsonOf<{ id: string; orderNumber: string }>(
    await guest.post(`${STORE_URL}/orders`, {
      data: {
        customer: { name: customerName, telephone: "+886912345678" },
        discountCode,
        invoice: { type: "personal" },
        items: [
          { addOns: [], menuItemId: cookie?.id, modifiers: {}, quantity: 2 },
        ],
        mode: "counter",
        payment: "Cash",
      },
    }),
  );
};

// 種子菜單的 Cookie 兩份，共 TWD 100，付現未付款
export const createCashOrder = async (
  playwright: PlaywrightWorkerArgs["playwright"],
  customerName: string,
  {
    discountCode,
    member,
  }: { discountCode?: string; member?: APIRequestContext } = {},
) => {
  const owner = await newOwner(playwright);
  const guest = await playwright.request.newContext({
    storageState: await member?.storageState(),
  });

  try {
    const { token } = await jsonOf<{ token: string }>(
      await owner.get(`${STORE_URL}/order-modes/counter/token`),
    );

    return await placeOrder(guest, token, customerName, discountCode);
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
