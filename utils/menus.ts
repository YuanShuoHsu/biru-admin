import { cache } from "react";

import { fetcher } from "./fetcher";

import type {
  StoreCatalogItemFilterField,
  StoreCatalogItemListResponse,
  StoreCatalogItemSortField,
  StoreCatalogModifierListResponse,
  StoreCatalogSectionListResponse,
} from "@/types/catalog";
import type { Menu, MenuItem } from "@/types/menus";

import { type GridQuery, getGridSearchParams } from "@/utils/dataGrid";

export const getAdminMenu = cache(
  async (menuId: string, init?: RequestInit) => {
    return fetcher<Menu>(`/api/menus/${menuId}`, init);
  },
);

export const getAdminMenuItem = cache(
  async (menuItemId: string, init?: RequestInit) => {
    return fetcher<MenuItem>(`/api/menu-items/${menuItemId}`, init);
  },
);

export const getAdminStoreCatalogItems = cache(
  async (
    organizationSlug: string,
    query: GridQuery<
      StoreCatalogItemFilterField,
      StoreCatalogItemSortField
    > = {},
    init?: RequestInit,
  ) => {
    const params = getGridSearchParams(query);
    const result = await fetcher<StoreCatalogItemListResponse>(
      `/api/organizations/${organizationSlug}/catalog?${params.toString()}`,
      init,
    );
    return {
      items: Array.isArray(result.data) ? result.data : [],
      total: result.total || 0,
    };
  },
);

export const getAdminStoreCatalogSections = cache(
  async (organizationSlug: string, init?: RequestInit) => {
    const { data } = await fetcher<StoreCatalogSectionListResponse>(
      `/api/organizations/${organizationSlug}/catalog/sections`,
      init,
    );

    return Array.isArray(data) ? data : [];
  },
);

export const getAdminStoreCatalogModifiers = cache(
  async (organizationSlug: string, init?: RequestInit) => {
    const { data } = await fetcher<StoreCatalogModifierListResponse>(
      `/api/organizations/${organizationSlug}/catalog/modifiers`,
      init,
    );

    return Array.isArray(data) ? data : [];
  },
);
