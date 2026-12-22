import useSWR from "swr";

import type {
  CatalogItem,
  CatalogItemListResponse,
  CatalogSection,
  CatalogSectionListResponse,
} from "@/types/catalog";

import { fetcher } from "@/utils/fetcher";

const SECTIONS_URL = "/api/catalog/sections";

interface CatalogItemOptions {
  items: CatalogItem[];
  sections: CatalogSection[];
}

const getCatalogItemOptions = async (): Promise<CatalogItemOptions> => {
  const { data: sections } =
    await fetcher<CatalogSectionListResponse>(SECTIONS_URL);
  const itemLists = await Promise.all(
    sections.map(({ id }) =>
      fetcher<CatalogItemListResponse>(`${SECTIONS_URL}/${id}/items`),
    ),
  );

  return { items: itemLists.flatMap(({ data }) => data), sections };
};

export const useCatalogItemOptions = (enabled: boolean) => {
  const {
    data: { items, sections } = { items: [], sections: [] },
    error,
    isLoading,
    mutate,
  } = useSWR(enabled && "catalog-item-options", getCatalogItemOptions);

  return { error, isLoading, items, mutate, sections };
};
