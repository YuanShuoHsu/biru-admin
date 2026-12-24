"use client";

import { useTranslations } from "next-intl";
import { useCallback, useMemo } from "react";
import useSWR from "swr";

import type { CatalogItem } from "@/types/catalog";
import type { OrganizationResponse } from "@/types/organizations";

import { getOrganizationLabel } from "@/utils/organizations";

export const useCatalogScopeLabel = (onStoresLoaded: () => void) => {
  const tCatalog = useTranslations("catalog");
  const tCommon = useTranslations("common");

  const { data: organizations } = useSWR<OrganizationResponse[]>(
    "/api/organizations?includeClosed=true",
    { onSuccess: onStoresLoaded },
  );

  const storeNames = useMemo(
    () =>
      new Map(
        organizations?.map((organization) => [
          organization.id,
          getOrganizationLabel(tCommon, organization),
        ]),
      ),
    [organizations, tCommon],
  );

  return useCallback(
    (ownerOrganizationId: CatalogItem["ownerOrganizationId"]) => {
      if (ownerOrganizationId === null) return tCatalog("sections.scope.brand");

      const store = storeNames.get(ownerOrganizationId);

      return store
        ? tCatalog("sections.scope.exclusiveTo", { store })
        : tCatalog("sections.scope.exclusive");
    },
    [storeNames, tCatalog],
  );
};
