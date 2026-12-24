import type { CupSize } from "@/types/catalog";

export const DEFAULT_CUP_SIZE: CupSize = "12oz";

export const DRINK_FACT_FIELDS = [
  "sugarMaxG",
  "caloriesMaxKcal",
  "caffeineMaxMg",
] as const;

export const DRINK_ORIGIN_FIELDS = ["tea", "coffee"] as const;
