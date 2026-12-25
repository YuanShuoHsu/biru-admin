import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { cache } from "react";

import { fetcher } from "./fetcher";

import { STORE_TIMEZONE } from "@/constants/timezone";

import type {
  StoreCatalogItemFilterField,
  StoreCatalogItemListResponse,
  StoreCatalogItemSortField,
  StoreCatalogModifierListResponse,
  StoreCatalogSectionListResponse,
} from "@/types/catalog";
import type { Menu, MenuItem } from "@/types/menus";

import { type GridQuery, getGridSearchParams } from "@/utils/dataGrid";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

// API 計價用同一個格式判斷促銷期間，改這裡要一起改
const PROMO_DATE_PATTERN =
  /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2}))?$/;

export const storeDateOf = (value: string): string | null => {
  if (!PROMO_DATE_PATTERN.test(value)) return null;
  const date = dayjs.utc(value);
  return date.isValid() ? date.tz(STORE_TIMEZONE).format("YYYY-MM-DD") : null;
};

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
