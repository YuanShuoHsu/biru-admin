import {
  type components,
  prepaidPurchaseFilterFieldValues,
  prepaidPurchaseSortFieldValues,
} from "@/types/api";

export type CreatePrepaidRefundDto =
  components["schemas"]["CreatePrepaidRefundDto"];
export type PrepaidPlan = components["schemas"]["PrepaidPlanResponseDto"];
export type PrepaidPlanListResponse =
  components["schemas"]["PrepaidPlanListResponseDto"];
export type PrepaidPurchase = components["schemas"]["PrepaidPurchaseDto"];
export type PrepaidPurchaseListResponse =
  components["schemas"]["PrepaidPurchaseListResponseDto"];
export type PrepaidRefundPreview =
  components["schemas"]["PrepaidRefundPreviewDto"];
export type PrepaidReport = components["schemas"]["PrepaidReportResponseDto"];
export type PrepaidReportRow = components["schemas"]["PrepaidReportRowDto"];
export type PrepaidSetting = components["schemas"]["PrepaidSettingResponseDto"];
export type PurchasedPrepaidTicket =
  components["schemas"]["PurchasedPrepaidTicketDto"];

export type UpdatePrepaidSettingDto =
  components["schemas"]["UpdatePrepaidSettingDto"];

export type PrepaidPurchaseFilterField =
  (typeof prepaidPurchaseFilterFieldValues)[number];
export type PrepaidPurchaseSortField =
  (typeof prepaidPurchaseSortFieldValues)[number];
