import { type APIRequestContext, test as base, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

import { postAuth, registerPlatformAdmin } from "./accounts";
import { API_URL } from "./catalogItems";

export interface StoreFixture {
  id: string;
  name: string;
  slug: string;
}

export const newStoreName = () => `e2e-${randomUUID().slice(0, 8)}`;

export const addDiningTables = async (
  storeAdmin: APIRequestContext,
  slug: string,
  tableNumbers: number[],
) => {
  const added = await storeAdmin.post(
    `${API_URL}/api/organizations/${slug}/dining-tables`,
    { data: { maxPartySize: 4, minPartySize: 1, tableNumbers } },
  );
  expect(added.ok(), await added.text()).toBe(true);
};

// 有交易紀錄的門市不能刪，改成停業
export const removeStore = async (request: APIRequestContext, id: string) => {
  const deleted = await postAuth(request, "organization/delete", {
    organizationId: id,
  });
  if (deleted.ok()) return;

  const closed = await request.post(`${API_URL}/api/organizations/${id}/close`);
  expect(closed.ok(), await closed.text()).toBe(true);
};

export const createStore = async (
  storeAdmin: APIRequestContext,
): Promise<StoreFixture> => {
  const name = newStoreName();
  const created = await postAuth(storeAdmin, "organization/create", {
    addressCountry: "TW",
    addressLocality: "大園區",
    addressRegion: "桃園市",
    name,
    slug: name,
    streetAddress: "測試路 1 號",
  });
  expect(created.ok(), await created.text()).toBe(true);
  const { id } = (await created.json()) as { id: string };

  return { id, name, slug: name };
};

// 每個測試一間自己的門市，瀏覽器以開這間門市的平台管理員登入
export const test = base.extend<
  { otherStore: StoreFixture; store: StoreFixture },
  { storeAdmin: APIRequestContext }
>({
  otherStore: async ({ storeAdmin }, provide) => {
    const store = await createStore(storeAdmin);

    await provide(store);

    await removeStore(storeAdmin, store.id);
  },
  storageState: async ({ storeAdmin }, provide) => {
    await provide(await storeAdmin.storageState());
  },
  store: async ({ storeAdmin }, provide) => {
    const store = await createStore(storeAdmin);

    await provide(store);

    await removeStore(storeAdmin, store.id);
  },
  // 註冊和登入有限流，同一個 worker 共用一位
  storeAdmin: [
    async ({ playwright }, provide) => {
      const storeAdmin = await registerPlatformAdmin(playwright);
      await provide(storeAdmin);
      await storeAdmin.dispose();
    },
    { scope: "worker", timeout: 120_000 },
  ],
});
