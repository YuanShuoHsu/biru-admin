import useSWR from "swr";

import type {
  CatalogItem,
  CatalogItemListResponse,
  CatalogSection,
  CatalogSectionListResponse,
} from "@/types/catalog";

import { fetcher } from "@/utils/fetcher";

interface CatalogItemOptions {
  items: CatalogItem[];
  sections: CatalogSection[];
}

const getCatalogItemOptions = async (): Promise<CatalogItemOptions> => {
  const [{ data: sections }, { data: items }] = await Promise.all([
    fetcher<CatalogSectionListResponse>("/api/catalog/sections"),
    fetcher<CatalogItemListResponse>("/api/catalog/items"),
  ]);

  return {
    items: sections.flatMap(({ id }) =>
      items.filter(({ catalogSectionId }) => catalogSectionId === id),
    ),
    sections,
  };
};

export const useCatalogItemOptions = (enabled = true) => {
  const {
    data: { items, sections } = { items: [], sections: [] },
    error,
    isLoading,
    mutate,
  } = useSWR(enabled && "catalog-item-options", getCatalogItemOptions);

  return { error, isLoading, items, mutate, sections };
};
