import useSWR from "swr";

import type {
  CatalogModifier,
  CatalogModifierGroup,
  CatalogModifierGroupListResponse,
  CatalogModifierListResponse,
} from "@/types/catalog";

import { fetcher } from "@/utils/fetcher";

const MODIFIER_GROUPS_URL = "/api/catalog/modifier-groups";

export interface CatalogModifierOption {
  group: CatalogModifierGroup;
  modifier: CatalogModifier;
}

const getCatalogModifierOptions = async (
  groups: CatalogModifierGroup[],
): Promise<CatalogModifierOption[]> => {
  const modifierLists = await Promise.all(
    groups.map(({ id }) =>
      fetcher<CatalogModifierListResponse>(
        `${MODIFIER_GROUPS_URL}/${id}/modifiers`,
      ),
    ),
  );

  return groups.flatMap((group, index) =>
    modifierLists[index].data.map((modifier) => ({ group, modifier })),
  );
};

export const useCatalogModifierOptions = () => {
  const { data: { data: groups } = { data: [] }, isLoading: groupsLoading } =
    useSWR("catalog-modifier-group-options", () =>
      fetcher<CatalogModifierGroupListResponse>(MODIFIER_GROUPS_URL),
    );
  const { data: options = [], isLoading: optionsLoading } = useSWR(
    groups.length > 0 && ["catalog-modifier-options", groups],
    ([, modifierGroups]) => getCatalogModifierOptions(modifierGroups),
  );

  return {
    groups,
    groupsLoading,
    options,
    optionsLoading: groupsLoading || optionsLoading,
  };
};
