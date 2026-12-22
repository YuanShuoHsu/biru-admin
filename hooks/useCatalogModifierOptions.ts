import useSWR from "swr";

import type {
  CatalogModifier,
  CatalogModifierGroup,
  CatalogModifierGroupListResponse,
  CatalogModifierListResponse,
} from "@/types/catalog";

import { fetcher } from "@/utils/fetcher";

export interface CatalogModifierOption {
  group: CatalogModifierGroup;
  modifier: CatalogModifier;
}

interface CatalogModifierOptions {
  groups: CatalogModifierGroup[];
  options: CatalogModifierOption[];
}

const getCatalogModifierOptions = async (): Promise<CatalogModifierOptions> => {
  const [{ data: groups }, { data: modifiers }] = await Promise.all([
    fetcher<CatalogModifierGroupListResponse>("/api/catalog/modifier-groups"),
    fetcher<CatalogModifierListResponse>("/api/catalog/modifiers"),
  ]);

  return {
    groups,
    options: groups.flatMap((group) =>
      modifiers
        .filter(
          ({ catalogModifierGroupId }) => catalogModifierGroupId === group.id,
        )
        .map((modifier) => ({ group, modifier })),
    ),
  };
};

export const useCatalogModifierOptions = () => {
  const { data: { groups, options } = { groups: [], options: [] }, isLoading } =
    useSWR("catalog-modifier-options", getCatalogModifierOptions);

  return { groups, isLoading, options };
};
