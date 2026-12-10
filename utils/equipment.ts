import { cache } from "react";

import { fetcher } from "./fetcher";

import type { EquipmentListResponse } from "@/types/equipment";

import { type GridQuery, getGridSearchParams } from "@/utils/dataGrid";

export const getEquipment = cache(
  async (
    organizationSlug: string,
    query: GridQuery<never, never> = {},
    init?: RequestInit,
  ) => {
    const result = await fetcher<EquipmentListResponse>(
      `/api/organizations/${organizationSlug}/equipment?${getGridSearchParams(query).toString()}`,
      init,
    );

    return {
      equipment: Array.isArray(result.data) ? result.data : [],
      total: result.total || 0,
    };
  },
);
