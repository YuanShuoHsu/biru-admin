import { cache } from "react";

import { fetcher } from "./fetcher";

import type { PromotionListResponse } from "@/types/promotions";

export const getPromotionsPath = (organizationSlug?: string) =>
  organizationSlug
    ? `/api/organizations/${organizationSlug}/promotions`
    : "/api/promotions";

export const getPromotions = cache(
  (organizationSlug?: string, init?: RequestInit) =>
    fetcher<PromotionListResponse>(getPromotionsPath(organizationSlug), init),
);
