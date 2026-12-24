import { authClient } from "@/lib/auth-client";

import type { components } from "@/types/api";

export type ActiveOrganization = typeof authClient.$Infer.ActiveOrganization;
export type Invitation = typeof authClient.$Infer.Invitation;
export type Member = typeof authClient.$Infer.Member;
export type Organization = typeof authClient.$Infer.Organization;
export type Team = typeof authClient.$Infer.Team;

export type CreateSpecialHoursDto =
  components["schemas"]["CreateSpecialHoursDto"];
export type CreateTabletDto = components["schemas"]["CreateTabletDto"];
export type EcpayMerchantKind = components["schemas"]["EcpayMerchantKind"];
export type EcpayMerchants = components["schemas"]["EcpayMerchantsResponseDto"];
export type InvoicePrinterSetting =
  components["schemas"]["InvoicePrinterSettingDto"];
export type CreateManualPrintJobDto =
  components["schemas"]["CreateManualPrintJobDto"];
export type InvoicePrinterStatus =
  components["schemas"]["InvoicePrinterStatusDto"];
export type MyOrganization = components["schemas"]["MyOrganizationListItemDto"];
export type OperatingTypeResponse =
  components["schemas"]["OperatingTypeResponseDto"];
export type OrganizationOperatingType =
  components["schemas"]["OrganizationOperatingType"];
export type OrganizationResponse =
  components["schemas"]["OrganizationResponseDto"];
export type OrganizationStats =
  components["schemas"]["OrganizationStatsResponseDto"];
export type OrganizationWifi =
  components["schemas"]["OrganizationWifiResponseDto"];
export type PrinterCredentials = components["schemas"]["PrinterCredentialsDto"];
export type ProcessSpecialHoursAffectedDto =
  components["schemas"]["ProcessSpecialHoursAffectedDto"];
export type SpecialHours = components["schemas"]["SpecialHoursDto"];
export type SpecialHoursAffected =
  components["schemas"]["SpecialHoursAffectedDto"];
export type SpecialHoursAffectedOrder =
  components["schemas"]["SpecialHoursAffectedOrderDto"];
export type SpecialHoursProcessResponse =
  components["schemas"]["SpecialHoursProcessResponseDto"];
export type SpecialHoursProcessStatus =
  components["schemas"]["SpecialHoursProcessStatus"];
export type Tablet = components["schemas"]["TabletResponseDto"];
export type TaxRegistration = components["schemas"]["TaxRegistrationDto"];
export type UpdateEcpayMerchantDto =
  components["schemas"]["UpdateEcpayMerchantDto"];
export type UpdateOperatingTypeDto =
  components["schemas"]["UpdateOperatingTypeDto"];
export type UpdateOrganizationMenuSettingsDto =
  components["schemas"]["UpdateOrganizationMenuSettingsDto"];
export type UpdateOrganizationReviewSettingsDto =
  components["schemas"]["UpdateOrganizationReviewSettingsDto"];
export type UpdateOrganizationWifiDto =
  components["schemas"]["UpdateOrganizationWifiDto"];
export type UpdateSpecialHoursDto =
  components["schemas"]["UpdateSpecialHoursDto"];
