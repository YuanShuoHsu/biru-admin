import { cache } from "react";

import { fetcher } from "./fetcher";

import type {
  PrepaidPlanListResponse,
  PrepaidPurchaseFilterField,
  PrepaidPurchaseListResponse,
  PrepaidPurchaseSortField,
  PrepaidReport,
} from "@/types/prepaid";

import { type GridQuery, getGridSearchParams } from "@/utils/dataGrid";

export const getPrepaidPlans = cache((init?: RequestInit) =>
  fetcher<PrepaidPlanListResponse>("/api/prepaid-plans", init),
);

export const getPrepaidPurchases = cache(
  (
    organizationSlug: string,
    query: GridQuery<PrepaidPurchaseFilterField, PrepaidPurchaseSortField> = {},
    init?: RequestInit,
  ) =>
    fetcher<PrepaidPurchaseListResponse>(
      `/api/organizations/${organizationSlug}/prepaid-purchases?${getGridSearchParams(query).toString()}`,
      init,
    ),
);

export const getPrepaidReport = cache((month: string, init?: RequestInit) =>
  fetcher<PrepaidReport>(`/api/prepaid-reports?month=${month}`, init),
);
