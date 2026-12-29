import { cache } from "react";

import { fetcher } from "./fetcher";

import type { Partner, PartnerCommissionPlan } from "@/types/partners";

export const getPartners = cache((init?: RequestInit) =>
  fetcher<Partner[]>("/api/partners", init),
);

export const getPartner = cache((partnerId: string, init?: RequestInit) =>
  fetcher<Partner>(`/api/partners/${partnerId}`, init),
);

export const getPartnerCommissionPlans = cache((init?: RequestInit) =>
  fetcher<PartnerCommissionPlan[]>("/api/partner-commission-plans", init),
);
