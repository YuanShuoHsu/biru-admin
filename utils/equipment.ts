import { cache } from "react";

import { fetcher } from "./fetcher";

import type {
  EquipmentListResponse,
  EquipmentMaintenanceTask,
} from "@/types/equipment";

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

export const hasNoCountedMenuItems = ({
  intervalServings,
  menuItemIds,
}: EquipmentMaintenanceTask) =>
  intervalServings !== null && menuItemIds.length === 0;
