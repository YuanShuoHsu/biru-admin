import {
  type APIRequestContext,
  type PlaywrightWorkerArgs,
  test as base,
  expect,
} from "@playwright/test";
import { randomUUID } from "node:crypto";

import type { StoreCatalogItemListResponse } from "@/types/catalog";

import { storageStateOf } from "./auth";

export const API_URL =
  process.env.NEXT_PUBLIC_NEST_URL ?? "http://localhost:3001";
export const STORE_URL = `${API_URL}/api/organizations/e2e-store`;
const CATALOG_URL = `${API_URL}/api/catalog`;

const LANGUAGES = ["zh-TW", "zh-CN", "en", "ja", "ko"];

export const localized = (text: string) =>
  Object.fromEntries(LANGUAGES.map((language) => [language, text]));

export const newPlatformAdmin = (
  playwright: PlaywrightWorkerArgs["playwright"],
) =>
  playwright.request.newContext({
    extraHTTPHeaders: { origin: "http://localhost:3002" },
    storageState: storageStateOf("PLATFORM_ADMIN"),
  });

const post = async <T>(
  request: APIRequestContext,
  url: string,
  data: object,
) => {
  const response = await request.post(url, { data });
  expect(response.ok(), await response.text()).toBe(true);

  return (await response.json()) as T;
};

export const getJson = async <T>(request: APIRequestContext, url: string) => {
  const response = await request.get(url);
  expect(response.ok(), await response.text()).toBe(true);

  return (await response.json()) as T;
};

export const listingOf = async (request: APIRequestContext, name: string) => {
  const { data } = await getJson<StoreCatalogItemListResponse>(
    request,
    `${STORE_URL}/catalog?${new URLSearchParams({ quickFilterValue: name })}`,
  );

  return data[0]?.listing;
};

export interface CatalogFixture {
  itemId: string;
  modifierGroupId: string;
  modifierId: string;
  name: string;
  sectionId: string;
}

// 每個測試一組自己的分類、選項和品項，測完刪掉，清單才不會把種子資料擠到下一頁
export const test = base.extend<{
  catalog: CatalogFixture;
  platformAdmin: APIRequestContext;
}>({
  catalog: async ({ platformAdmin }, provide) => {
    const name = `E2E ${randomUUID().slice(0, 8)}`;
    const { id: sectionId } = await post<{ id: string }>(
      platformAdmin,
      `${CATALOG_URL}/sections`,
      { name: localized(name) },
    );
    const { id: modifierGroupId } = await post<{ id: string }>(
      platformAdmin,
      `${CATALOG_URL}/modifier-groups`,
      {
        displayName: localized(name),
        maxSelectionCount: 1,
        minSelectionCount: 0,
      },
    );
    const { id: modifierId } = await post<{ id: string }>(
      platformAdmin,
      `${CATALOG_URL}/modifier-groups/${modifierGroupId}/modifiers`,
      { displayName: localized(name) },
    );
    const { id: itemId } = await post<{ id: string }>(
      platformAdmin,
      `${CATALOG_URL}/sections/${sectionId}/items`,
      {
        modifierGroupIds: [modifierGroupId],
        name: localized(name),
        suggestedPrice: "100",
      },
    );

    await provide({ itemId, modifierGroupId, modifierId, name, sectionId });

    // 還在販售的品項不能刪，先下架
    const listing = await listingOf(platformAdmin, name);
    if (listing?.offer)
      await platformAdmin.patch(
        `${API_URL}/api/offers/${listing.offer.id}/availability`,
        { data: { availability: "Discontinued" } },
      );
    for (const path of [
      `items/${itemId}`,
      `sections/${sectionId}`,
      `modifier-groups/${modifierGroupId}`,
    ]) {
      const response = await platformAdmin.delete(`${CATALOG_URL}/${path}`);
      expect(response.ok(), await response.text()).toBe(true);
    }
  },
  platformAdmin: async ({ playwright }, provide) => {
    const platformAdmin = await newPlatformAdmin(playwright);
    await provide(platformAdmin);
    await platformAdmin.dispose();
  },
});

export const listItem = async (
  platformAdmin: APIRequestContext,
  catalogItemId: string,
) => {
  const { id } = await post<{ id: string }>(
    platformAdmin,
    `${STORE_URL}/menu-items`,
    { catalogItemId, offer: { price: "100" } },
  );

  return id;
};
