import type { ChipProps } from "@mui/material";

import type {
  BaseUnitCode,
  PurchaseOrderStatus,
  SupplierBillStatus,
  UnitCode,
} from "@/types/inventory";

export const UNIT_FACTORS: Record<UnitCode, number> = {
  GRM: 1,
  H87: 1,
  KGM: 1000,
  LTR: 1000,
  MLT: 1,
};

export const BASE_UNIT_CODES: Record<UnitCode, BaseUnitCode> = {
  GRM: "GRM",
  H87: "H87",
  KGM: "GRM",
  LTR: "MLT",
  MLT: "MLT",
};

const SELECTABLE_UNIT_CODES: UnitCode[] = ["GRM", "KGM", "H87"];

export const unitCodeOptionsOf = (current?: UnitCode | null): UnitCode[] =>
  current && BASE_UNIT_CODES[current] === "MLT"
    ? [...SELECTABLE_UNIT_CODES, "MLT", "LTR"]
    : SELECTABLE_UNIT_CODES;

export const PURCHASE_ORDER_STATUS_COLORS: Record<
  PurchaseOrderStatus,
  ChipProps["color"]
> = {
  cancelled: "default",
  draft: "default",
  partiallyReceived: "warning",
  received: "success",
  submitted: "info",
};

export const SUPPLIER_BILL_STATUS_COLORS: Record<
  SupplierBillStatus,
  ChipProps["color"]
> = {
  overdue: "error",
  paid: "success",
  unpaid: "warning",
};

export const PIECE_UNIT_TEXT_MAX_LENGTH = 20;

export const SHELF_LIFE_DAYS_MAX = 3650;

export const SUPPLIER_LEAD_DAYS_MAX = 365;

export const SUPPLIER_PAYMENT_TERM_DAYS_MAX = 365;
