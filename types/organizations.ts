import { authClient } from "@/lib/auth-client";

import type { components } from "@/types/api";

export type ActiveOrganization = typeof authClient.$Infer.ActiveOrganization;
export type Invitation = typeof authClient.$Infer.Invitation;
export type Member = typeof authClient.$Infer.Member;
export type Organization = typeof authClient.$Infer.Organization;
export type Team = typeof authClient.$Infer.Team;

export type CopyStoreSetupDto = components["schemas"]["CopyStoreSetupDto"];
export type CopyStoreSetupResponse =
  components["schemas"]["CopyStoreSetupResponseDto"];
export type CreateDiningTableCombinationDto =
  components["schemas"]["CreateDiningTableCombinationDto"];
export type CreateDiningTablesDto =
  components["schemas"]["CreateDiningTablesDto"];
export type CreateSpecialHoursDto =
  components["schemas"]["CreateSpecialHoursDto"];
export type CreateTabletDto = components["schemas"]["CreateTabletDto"];
export type DeliveryPlatform = components["schemas"]["DeliveryPlatform"];
export type DeliveryPlatformStore =
  components["schemas"]["DeliveryPlatformStoreDto"];
export type DiningTable = components["schemas"]["DiningTableDto"];
export type DiningTableCombination =
  components["schemas"]["DiningTableCombinationDto"];
export type DiningTableHasReservationsResponse =
  components["schemas"]["DiningTableHasReservationsResponseDto"];
export type DiningTablesResponse =
  components["schemas"]["DiningTablesResponseDto"];
export type EcpayMerchantKind = components["schemas"]["EcpayMerchantKind"];
export type EcpayMerchants = components["schemas"]["EcpayMerchantsResponseDto"];
export type CreateManualPrintJobDto =
  components["schemas"]["CreateManualPrintJobDto"];
export type InvoicePrinterStatus =
  components["schemas"]["InvoicePrinterStatusDto"];
export type MyOrganization = components["schemas"]["MyOrganizationListItemDto"];
export type OperatingTypeResponse =
  components["schemas"]["OperatingTypeResponseDto"];
export type LabelPrinterStatus = components["schemas"]["LabelPrinterStatusDto"];

export type OrderLabelPreview = components["schemas"]["OrderLabelPreviewDto"];
export type OrderLabelSetting = components["schemas"]["OrderLabelSettingDto"];
export type OrganizationOperatingType =
  components["schemas"]["OrganizationOperatingType"];
export type OrganizationResponse =
  components["schemas"]["OrganizationResponseDto"];
export type OrganizationStats =
  components["schemas"]["OrganizationStatsResponseDto"];
export type OrganizationWifi =
  components["schemas"]["OrganizationWifiResponseDto"];
export type PublicOrganization =
  components["schemas"]["OrganizationDetailResponseDto"];
export type PrinterCredentials = components["schemas"]["PrinterCredentialsDto"];
export type ProcessSpecialHoursAffectedDto =
  components["schemas"]["ProcessSpecialHoursAffectedDto"];
export type SpecialHours = components["schemas"]["SpecialHoursDto"];
export type SpecialHoursAffected =
  components["schemas"]["SpecialHoursAffectedDto"];
export type SpecialHoursAffectedOrder =
  components["schemas"]["SpecialHoursAffectedOrderDto"];
export type SpecialHoursAffectedReservation =
  components["schemas"]["SpecialHoursAffectedReservationDto"];
export type SpecialHoursProcessResponse =
  components["schemas"]["SpecialHoursProcessResponseDto"];
export type SpecialHoursProcessStatus =
  components["schemas"]["SpecialHoursProcessStatus"];
export type Tablet = components["schemas"]["TabletResponseDto"];
export type TaxRegistration = components["schemas"]["TaxRegistrationDto"];
export type UpdateDiningTablesDto =
  components["schemas"]["UpdateDiningTablesDto"];
export type UpdateDeliveryPlatformStoreDto =
  components["schemas"]["UpdateDeliveryPlatformStoreDto"];
export type UpdateEcpayMerchantDto =
  components["schemas"]["UpdateEcpayMerchantDto"];
export type UpdateOperatingTypeDto =
  components["schemas"]["UpdateOperatingTypeDto"];
export type UpdateOrganizationMenuSettingsDto =
  components["schemas"]["UpdateOrganizationMenuSettingsDto"];
export type UpdateOrganizationDriveThruDto =
  components["schemas"]["UpdateOrganizationDriveThruDto"];
export type UpdateOrganizationOpeningDto =
  components["schemas"]["UpdateOrganizationOpeningDto"];
export type UpdateOrganizationReviewSettingsDto =
  components["schemas"]["UpdateOrganizationReviewSettingsDto"];
export type UpdateOrganizationWifiDto =
  components["schemas"]["UpdateOrganizationWifiDto"];
export type UpdateSpecialHoursDto =
  components["schemas"]["UpdateSpecialHoursDto"];

export type PrinterSetting =
  | components["schemas"]["InvoicePrinterSettingDto"]
  | components["schemas"]["LabelPrinterSettingDto"];
