import { cache } from "react";

import { fetcher } from "./fetcher";

import type {
  PrepaidPlanListResponse,
  PrepaidPurchaseFilterField,
  PrepaidPurchaseListResponse,
  PrepaidPurchaseSortField,
  PrepaidReport,
  PrepaidSetting,
} from "@/types/prepaid";

import { type GridQuery, getGridSearchParams } from "@/utils/dataGrid";

export const getPrepaidPlans = cache((init?: RequestInit) =>
  fetcher<PrepaidPlanListResponse>("/api/prepaid-plans", init),
);

export const getPrepaidPurchases = cache(
  (
    query: GridQuery<PrepaidPurchaseFilterField, PrepaidPurchaseSortField> = {},
    init?: RequestInit,
    organizationSlug?: string,
  ) =>
    fetcher<PrepaidPurchaseListResponse>(
      `/api/${organizationSlug ? `organizations/${organizationSlug}/` : ""}prepaid-purchases?${getGridSearchParams(query).toString()}`,
      init,
    ),
);

export const getPrepaidReport = cache((month: string, init?: RequestInit) =>
  fetcher<PrepaidReport>(`/api/prepaid-reports?month=${month}`, init),
);

export const getPrepaidSetting = cache((init?: RequestInit) =>
  fetcher<PrepaidSetting>("/api/prepaid-settings", init),
);
