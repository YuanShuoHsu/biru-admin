"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import useSWR from "swr";

import DataGrid from "@/components/DataGrid";
import EmptyCell, { renderEmptyableCell } from "@/components/EmptyCell";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";
import { PLATFORM_ORGANIZATION_ID } from "@/constants/organizations";
import {
  DEFAULT_PAGE_SIZE,
  DEFAULT_PAGINATION_QUERY,
  getPageSizeOptions,
} from "@/constants/pagination";

import { useAuditLogObjectLabels } from "@/hooks/useAuditLogObjectLabels";
import { useAuditLogValueLabels } from "@/hooks/useAuditLogValueLabels";
import { useDataGridQueryState } from "@/hooks/useDataGridQueryState";
import {
  useDateFilterOperators,
  useEnumFilterOperators,
  useStringFilterOperators,
} from "@/hooks/useFilterOperators";
import { useUpdateQuery } from "@/hooks/useUpdateQuery";

import { routing, type Locale } from "@/i18n/routing";

import { FilterAlt } from "@mui/icons-material";
import {
  Chip,
  Divider,
  IconButton,
  Link as MuiLink,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";
import { useGridApiRef } from "@mui/x-data-grid";

import type {
  AuditAction,
  AuditLogFilterField,
  AuditLogListResponse,
  AuditLogResponse,
  AuditLogSortField,
  AuditResource,
} from "@/types/audit";
import type { FilterOperator, SortDirection } from "@/types/dataGrid";
import type { Ingredient } from "@/types/inventory";
import type { LocalizedText } from "@/types/locale";
import type { Organization, OrganizationResponse } from "@/types/organizations";

import { formatLeaveDuration, weekdayDate } from "@/utils/attendance";
import {
  ADMIN_SCOPE_AUDIT_RESOURCES,
  PLATFORM_ADMIN_AUDIT_RESOURCES,
  getAuditLogHref,
  getAuditLogsPath,
} from "@/utils/audit";
import { getDataGridSearchParams } from "@/utils/dataGrid";
import { getAuditLogEnumOptions } from "@/utils/enumOptions";
import { fetcher } from "@/utils/fetcher";
import { getHref } from "@/utils/href";
import { formatStock } from "@/utils/ingredients";
import { localize } from "@/utils/locale";

const ChangesStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(1.5),
  height: "100%",
}));

const StyledDivider = styled(Divider)(({ theme }) => ({
  marginTop: theme.spacing(1.5),
  marginBottom: theme.spacing(1.5),
}));

const ChangeImage = styled("img", {
  shouldForwardProp: (prop) => prop !== "dimmed",
})<{ dimmed: boolean }>(({ dimmed, theme }) => ({
  height: theme.spacing(4),
  width: "auto",
  borderRadius: theme.shape.borderRadius,

  ...(dimmed && {
    opacity: 0.5,
  }),
}));

const StyledLink = styled(MuiLink, {
  shouldForwardProp: (prop) => prop !== "removed",
})<{ removed: boolean }>(({ removed }) => ({
  display: "block",
  maxWidth: "20ch",
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",

  ...(removed && {
    textDecoration: "line-through",
  }),
}));

const StyledTypography = styled(Typography, {
  shouldForwardProp: (prop) => prop !== "removed",
})<{ removed: boolean }>(({ removed }) => ({
  ...(removed && {
    textDecoration: "line-through",
  }),
}));

const ChangeRowStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(0.5),
}));

const ACTION_COLORS: Record<AuditAction, "error" | "info" | "success"> = {
  cancel: "error",
  consume: "info",
  create: "success",
  delete: "error",
  export: "info",
  publish: "info",
  refund: "success",
  request: "info",
  restore: "success",
  review: "info",
  update: "info",
  withdraw: "info",
};

const FIELD_LABEL_KEYS = {
  name: "field.name",
  displayName: "field.displayName",
  "catalogModifier.displayName": "field.modifierDisplayName",
  "modifier.displayName": "field.modifierDisplayName",
  "announcement.content": "field.announcementContent",
  "announcement.endsOn": "field.announcementEndsOn",
  "announcement.requiresRead": "field.announcementRequiresRead",
  "announcement.startsOn": "field.announcementStartsOn",
  "announcement.teamIds": "field.announcementAudience",
  "announcement.title": "field.announcementTitle",
  "announcement.version": "field.announcementVersion",
  description: "field.description",
  image: "field.image",
  mediaType: "field.mediaType",
  mediaUrl: "field.mediaUrl",
  alt: "field.alt",
  brand: "field.brand",
  nutrition: "field.nutrition",
  drinkFacts: "field.drinkFacts",
  ingredientOrigins: "field.ingredientOrigins",
  suitableForDiet: "field.suitableForDiet",
  servingTemperatures: "field.servingTemperatures",
  servingTemperature: "field.servingTemperatures",
  cupSize: "field.cupSize",
  cupSeal: "field.cupSeal",
  staffBenefit: "field.staffBenefit",
  sweetness: "field.sweetness",
  fixedSweetnessLevel: "field.fixedSweetnessLevel",
  fixedSpiceLevel: "field.fixedSpiceLevel",
  recommendedServingTemperatureLevel:
    "field.recommendedServingTemperatureLevel",
  recommendedSweetnessLevel: "field.recommendedSweetnessLevel",
  recommendedSpiceLevel: "field.recommendedSpiceLevel",
  spiceLevel: "field.spiceLevel",
  availability: "field.availability",
  availableModes: "field.availableModes",
  isActive: "field.isActive",
  discountCurrency: "field.discountCurrency",
  price: "field.price",
  priceSpecification: "field.priceSpecification",
  priceAdjustment: "field.priceAdjustment",
  eligibleQuantity: "field.eligibleQuantity",
  eligibleQuantityUnitCode: "field.eligibleQuantityUnitCode",
  "menuItem.eligibleQuantity": "field.offerEligibleQuantity",
  unitCode: "field.unitCode",
  inventoryLevel: "field.inventoryLevel",
  inventoryLevelUnitText: "field.inventoryLevelUnitText",
  pieceWeight: "field.pieceWeight",
  pieceUnitText: "field.pieceUnitText",
  dailyLimit: "field.dailyLimit",
  lowStockThreshold: "field.lowStockThreshold",
  unlimitedStock: "field.unlimitedStock",
  recipeYield: "field.recipeYield",
  recipeInstructions: "field.recipeInstructions",
  requiredQuantity: "field.requiredQuantity",
  supplierId: "field.supplier",
  "supplier.taxId": "field.organizationTaxId",
  paymentTerms: "field.paymentTerms",
  paymentTermDays: "field.paymentTermDays",
  filingPeriod: "field.filingPeriod",
  untaxedAmount: "field.untaxedAmount",
  taxAmount: "field.taxAmount",
  totalAmount: "field.totalAmount",
  dueOn: "field.dueOn",
  "supplierBill.invoiceDate": "field.supplierInvoiceDate",
  "supplierBill.inputTaxDeductible": "field.supplierInputTaxDeductible",
  ingredientId: "field.ingredient",
  recipeId: "field.recipe",
  minSelectionCount: "field.minSelectionCount",
  maxSelectionCount: "field.maxSelectionCount",
  modifierGroupId: "field.modifierGroup",
  menuId: "field.menu",
  menuSectionId: "field.menuSection",
  catalogSectionId: "field.menuSection",
  parentSectionId: "field.parentSection",
  parentCatalogSectionId: "field.parentSection",
  menuItemId: "field.menuItem",
  addOnMenuSectionId: "field.addOnMenuSection",
  addOnMenuItemId: "field.addOnMenuItem",
  couponId: "field.coupon",
  discount: "field.discount",
  maxDiscountedQuantity: "field.maxDiscountedQuantity",
  requiredMenuSectionIds: "field.requiredMenuSectionIds",
  source: "field.source",
  "purchaseOrder.source": "field.purchaseOrderSource",
  grantedBy: "field.grantedBy",
  userId: "field.user",
  usedAt: "field.usedAt",
  orderId: "field.order",
  orderStatus: "field.orderStatus",
  customer: "field.customer",
  partySize: "field.partySize",
  tableNumber: "field.tableNumber",
  confirmationNumber: "field.confirmationNumber",
  paymentMethod: "field.paymentMethod",
  paymentDate: "field.paymentDate",
  readyAt: "field.readyAt",
  preparedAt: "field.preparedAt",
  fireAt: "field.fireAt",
  firedAt: "field.firedAt",
  subtotal: "field.subtotal",
  total: "field.total",
  amount: "field.amount",
  "cashDevice.amount": "field.cashAmount",
  scope: "field.scope",
  channel: "field.channel",
  items: "field.items",
  reasonCode: "field.reasonCode",
  reason: "field.reason",
  "parentalReturn.reason": "field.explanation",
  invoiceAction: "field.invoiceAction",
  invoiceError: "field.invoiceError",
  allowanceNo: "field.allowanceNo",
  amountPerPoint: "field.amountPerPoint",
  board: "field.board",
  commissionPlanId: "field.commissionPlan",
  commissionType: "field.commissionType",
  commissionValue: "field.commissionValue",
  contact: "field.contact",
  payeeType: "field.payeeType",
  isHealthSupplementExempt: "field.isHealthSupplementExempt",
  withholdingTax: "field.withholdingTax",
  healthSupplement: "field.healthSupplement",
  paidOn: "field.paidOn",
  "partner.month": "field.settlementMonth",
  isTreat: "field.isTreat",
  resultsTokenCreatedAt: "field.resultsTokenCreatedAt",
  maxRank: "field.maxRank",
  milestoneSerial: "field.milestoneSerial",
  points: "field.points",
  milestoneNoticeRemaining: "field.milestoneNoticeRemaining",
  pointsValidityYears: "field.pointsValidityYears",
  accountingValuePerPoint: "field.accountingValuePerPoint",
  deliveryLeadTimeMinutes: "field.deliveryLeadTimeMinutes",
  url: "field.url",
  "banner.url": "field.bannerUrl",
  telephone: "field.telephone",
  newCustomerCommissionValue: "field.newCustomerCommissionValue",
  note: "field.note",
  monthlyAmount: "field.monthlyAmount",
  inputTaxDeductible: "field.inputTaxDeductible",
  uniformInvoice: "field.uniformInvoice",
  "operatingCost.category": "field.operatingCostCategory",
  "order.filterField": "field.exportFilterField",
  "order.filterOperator": "field.exportFilterOperator",
  "order.filterValue": "field.exportFilterValue",
  "order.quickFilterValue": "field.exportQuickFilterValue",
  "order.quickFilterEnums": "field.exportQuickFilterEnums",
  "order.sortBy": "field.exportSortBy",
  "order.sortDirection": "field.exportSortDirection",
  "order.rowCount": "field.exportRowCount",
  "withholdingUnit.rowCount": "field.exportRowCount",
  sortOrder: "field.sortOrder",
  slug: "field.slug",
  logo: "field.logo",
  currency: "field.currency",
  addressCountry: "field.addressCountry",
  addressLocality: "field.addressLocality",
  addressRegion: "field.addressRegion",
  extendedAddress: "field.extendedAddress",
  postalCode: "field.postalCode",
  streetAddress: "field.streetAddress",
  hasMap: "field.hasMap",
  openingHours: "field.openingHours",
  pointsEnabledAt: "field.pointsEnabledAt",
  pickupLeadMinutes: "field.pickupLeadMinutes",
  pickupMaxAdvanceDays: "field.pickupMaxAdvanceDays",
  pickupCutoffMinutes: "field.pickupCutoffMinutes",
  googleReviewUrl: "field.googleReviewUrl",
  dineInTableCount: "field.dineInTableCount",
  disabledAt: "field.disabledAt",
  "organization.taxId": "field.organizationTaxId",
  taxSuspendedFrom: "field.taxSuspendedFrom",
  taxResumedOn: "field.taxResumedOn",
  taxDeregisteredOn: "field.taxDeregisteredOn",
  "organization.validFrom": "field.specialHoursValidFrom",
  "organization.validThrough": "field.specialHoursValidThrough",
  paymentCredentialsUpdatedAt: "field.paymentCredentialsUpdatedAt",
  invoiceCredentialsUpdatedAt: "field.invoiceCredentialsUpdatedAt",
  prefix: "field.prefix",
  number: "field.number",
  status: "field.status",
  phoneNumber: "field.phoneNumber",
  email: "field.email",
  locale: "field.locale",
  serviceDate: "field.serviceDate",
  startAt: "field.startAt",
  endAt: "field.endAt",
  tableNumbers: "field.tableNumbers",
  minPartySize: "field.minPartySize",
  maxPartySize: "field.maxPartySize",
  keptAt: "field.keptAt",
  seatedAt: "field.seatedAt",
  cancelledAt: "field.cancelledAt",
  cancelReason: "field.cancelReason",
  calledAt: "field.calledAt",
  confirmedAt: "field.confirmedAt",
  endedAt: "field.endedAt",
  enabled: "field.enabled",
  excludedItemIds: "field.excludedItemIds",
  "checklistTemplate.enabled": "field.isActive",
  "checklistTemplate.label": "field.checklistItem",
  "checklistTemplate.minValue": "field.checklistItemMin",
  "checklistTemplate.maxValue": "field.checklistItemMax",
  paused: "field.paused",
  groups: "field.groups",
  holdMinutes: "field.holdMinutes",
  graceMinutes: "field.graceMinutes",
  cutoffMinutes: "field.cutoffMinutes",
  memberRole: "field.memberRole",
  inviterId: "field.inviter",
  invitationStatus: "field.invitationStatus",
  expiresAt: "field.expiresAt",
  role: "field.role",
  emailVerified: "field.emailVerified",
  banned: "field.banned",
  banReason: "field.banReason",
  banExpires: "field.banExpires",
  impersonatedBy: "field.impersonatedBy",
  passwordReset: "field.passwordReset",
  revokedSessions: "field.revokedSessions",
  twoFactorReset: "field.twoFactorReset",
  leaderboardConsentAt: "field.leaderboardConsentAt",
  nameRejectionNotifiedAt: "field.nameRejectionNotifiedAt",
  member: "field.member",
  closedAt: "field.closedAt",
  comingSoon: "field.comingSoon",
  driveThruEnabled: "field.driveThruEnabled",
  openingDate: "field.openingDate",
  actionLabel: "field.actionLabel",
  actionPath: "field.actionPath",
  "emailCampaign.body": "field.mailBody",
  "emailCampaign.scheduledAt": "field.mailScheduledAt",
  "emailCampaign.subject": "field.mailSubject",
  operatingType: "field.operatingType",
  "organization.externalStoreId": "field.deliveryPlatformStoreId",
  "organization.isEnabled": "field.deliveryPlatformEnabled",
  "organization.platform": "field.deliveryPlatform",
  allowLocalMenuItems: "field.allowLocalMenuItems",
  allowLocalPricing: "field.allowLocalPricing",
  widthMm: "field.labelWidthMm",
  heightMm: "field.labelHeightMm",
  autoPrint: "field.labelAutoPrint",
  startTime: "field.startTime",
  endTime: "field.endTime",
  breaks: "field.breaks",
  paidBreak: "field.paidBreak",
  minutes: "field.minutes",
  weeklyMinutes: "field.weeklyMinutes",
  weeklyMinutesHistory: "field.weeklyMinutesHistory",
  periodStart: "field.periodStart",
  originalEndsAt: "field.originalEndsAt",
  irreversible: "field.irreversible",
  username: "field.username",
  copies: "field.copies",
  text: "field.text",
  purpose: "field.purpose",
  carrierNum: "field.carrierNum",
  carrierType: "field.carrierType",
  customerAddr: "field.customerAddr",
  customerIdentifier: "field.customerIdentifier",
  customerName: "field.customerName",
  donateCode: "field.donateCode",
  invoiceDate: "field.invoiceDate",
  invoiceNumber: "field.invoiceNumber",
  paymentStatus: "field.paymentStatus",
  printResetCount: "field.printResetCount",
  printResetReason: "field.printResetReason",
  printedAt: "field.printedAt",
  rotatedAt: "field.rotatedAt",
  revokedAt: "field.revokedAt",
  submittedAt: "field.submittedAt",
  repliedAt: "field.repliedAt",
  performedAt: "field.performedAt",
  purchasedOn: "field.purchasedOn",
  randomNumber: "field.randomNumber",
  relateNumber: "field.relateNumber",
  type: "field.type",
  voidConsentedAt: "field.voidConsentedAt",
  voidedAt: "field.voidedAt",
} as const;

const ATTENDANCE_FIELD_LABEL_KEYS = {
  employeeId: "employee",
  "parentalChild.reference": "childReference",
  reference: "caseReference.label",
  leaveTypeId: "leaveType.label",
  childId: "parentalChild",
  kind: "kind.label",
  statutoryKind: "statutoryKind.label",
  teamId: "team",
  dayKind: "dayKind.label",
  startsAt: "startsAt",
  endsAt: "endsAt",
  eventDate: "eventDate",
  holidayDate: "holidaySubstitutes.holidayDate",
  returnsAt: "returnsAt",
  grantedMinutes: "grantedMinutes",
  paidPercent: "paidPercent",
  requiresBalance: "requiresBalance",
  medicalCertified: "medicalCertified",
  "hygieneTraining.category": "hygieneTrainings.category.label",
  checkedOn: "healthChecks.checkedOn",
  course: "hygieneTrainings.course",
  provider: "hygieneTrainings.provider",
  trainedOn: "hygieneTrainings.trainedOn",
  category: "earningCategory.label",
  acknowledgedViolations: "payroll.violations",
  "attendanceRequest.reason": "reviewReason",
  "leaveCase.reason": "reason.label",
  "leaveDeferral.reason": "balances.deferralReason",
  "leaveType.enabled": "enabled",
  "payslip.reason": "reviewReason",
  revocationReason: "revocationReason",
  revocationStatus: "revocationStatus.label",
  "shift.reason": "cancelReason",
  year: "year",
  month: "month",
  effectiveFrom: "effectiveFrom",
  hiredAt: "hiredAt",
  terminatedAt: "terminatedAt",
  terminationNoticedAt: "terminationNoticedAt",
  terminationReason: "terminationReason.label",
  birthDate: "birthDate",
  legalStatus: "legalStatus.label",
  taiwanStaySince: "taiwanStaySince",
  regularLeaveWeekday: "restWeekdays.regularLeaveWeekday",
  restDayWeekday: "restWeekdays.restDayWeekday",
  workPermits: "workPermits.label",
  studentVacations: "studentVacations.label",
  pregnancyPeriods: "pregnancyPeriods.label",
  nursingPeriods: "nursingPeriods.label",
  indigenousHolidays: "indigenousHolidays.label",
  "attendanceAvailability.weekly": "availability.weekly",
  "attendanceAvailability.exceptions": "availability.exceptions",
  allowedIps: "allowedIps.label",
  latitude: "latitude.label",
  longitude: "longitude.label",
  radiusMeters: "radiusMeters.label",
  "attendanceSetting.graceMinutes": "graceMinutes.label",
  payday: "payday.label",
  paydayNextMonth: "paydayNextMonth",
  overtimeAgreedFrom: "overtimeAgreedFrom.label",
  overtimeExtensionPeriods: "overtimeExtensionPeriods.label",
  laborInsuranceUnitCode: "laborInsuranceUnitCode.label",
  voluntaryLaborInsuranceFrom: "voluntaryLaborInsuranceFrom.label",
  occupationalIndustryCode: "occupationalIndustryCode.label",
  occupationalExperienceRateMicros: "occupationalExperienceRateMicros.label",
  taxId: "withholding.taxId",
  businessNumber: "withholding.unit.fields.businessNumber",
  taxOfficeCode: "withholding.unit.fields.taxOfficeCode",
  taxRegistrationNumber: "withholding.unit.fields.taxRegistrationNumber",
  "withholdingUnit.name": "withholding.unit.fields.name",
  "withholdingUnit.address": "withholding.unit.fields.address",
  agentName: "withholding.unit.fields.agentName",
  representativeName: "withholding.unit.fields.representativeName",
  contactName: "withholding.unit.fields.contactName",
  contactPhone: "withholding.unit.fields.contactPhone",
  contactEmail: "withholding.unit.fields.contactEmail",
} as const;

const COUPON_FIELD_LABEL_KEYS = {
  code: "code.label",
  scope: "scope.label",
  applicableOrganizationIds: "organizationScope.label",
  menuSectionIds: "menuSectionIds.label",
  menuItemIds: "menuItemIds.label",
  discountType: "discountType.label",
  discountValue: "discountValue.label",
  minSubtotal: "minSubtotal.label",
  newCustomerOnly: "newCustomerOnly.label",
  totalLimit: "totalLimit.label",
  perUserLimit: "perUserLimit.label",
  usedCount: "usage",
  pointsCost: "pointsCost.label",
  issueTrigger: "issueTrigger.label",
  issueMinSpend: "issueMinSpend.label",
  isPublic: "isPublic.label",
  isClaimable: "isClaimable.label",
  validFrom: "validFrom.label",
  validThrough: "validUntil.label",
} as const;

const FIELD_RANK = new Map(
  [
    ...Object.keys(ATTENDANCE_FIELD_LABEL_KEYS),
    ...Object.keys(COUPON_FIELD_LABEL_KEYS),
    ...Object.keys(FIELD_LABEL_KEYS),
  ].map((field, index) => [field, index]),
);

const LOCALES = new Set<string>(routing.locales);

const LOCALIZED_FIELDS = new Set([
  "actionLabel",
  "body",
  "alt",
  "description",
  "displayName",
  "name",
  "pieceUnitText",
  "recipeInstructions",
  "subject",
]);

const IMAGE_FIELDS = new Set(["image", "logo"]);

const isImageValue = (field: string, value: unknown): value is string =>
  typeof value === "string" &&
  (value.startsWith("data:image/") ||
    (IMAGE_FIELDS.has(field) && value.startsWith("https://")));

const isRedactedValue = (value: object) =>
  "redacted" in value && value.redacted === true;

const isUrlValue = (value: unknown): value is string =>
  typeof value === "string" && /^https?:\/\//.test(value);

const STOCK_FIELDS = new Set(["inventoryLevel", "lowStockThreshold"]);

const TIMESTAMP_FIELDS = new Set([
  "openingDate",
  "scheduledAt",
  "askedAt",
  "banExpires",
  "calledAt",
  "cancelledAt",
  "closedAt",
  "confirmedAt",
  "coupon.validFrom",
  "coupon.validThrough",
  "disabledAt",
  "endAt",
  "endedAt",
  "endsAt",
  "expiresAt",
  "fireAt",
  "firedAt",
  "invoiceCredentialsUpdatedAt",
  "invoiceDate",
  "keptAt",
  "leaderboardConsentAt",
  "nameRejectionNotifiedAt",
  "paymentCredentialsUpdatedAt",
  "paymentDate",
  "performedAt",
  "pointsEnabledAt",
  "preparedAt",
  "printedAt",
  "readyAt",
  "repliedAt",
  "resultsTokenCreatedAt",
  "returnsAt",
  "revokedAt",
  "rotatedAt",
  "seatedAt",
  "startAt",
  "startsAt",
  "submittedAt",
  "usedAt",
  "voidConsentedAt",
  "voidedAt",
]);

const DATE_FIELDS = new Set([
  "dueOn",
  "supplierBill.invoiceDate",
  "birthDate",
  "checkedOn",
  "eventDate",
  "from",
  "hiredAt",
  "holidayDate",
  "indigenousHolidays",
  "originalEndsAt",
  "paidOn",
  "periodStart",
  "purchasedOn",
  "serviceDate",
  "taiwanStaySince",
  "taxDeregisteredOn",
  "taxResumedOn",
  "taxSuspendedFrom",
  "terminatedAt",
  "terminationNoticedAt",
  "to",
  "trainedOn",
  "validFrom",
  "validThrough",
  "withholdingUnit.paymentDate",
]);

const MINUTE_FIELDS = new Set(["grantedMinutes", "minutes", "weeklyMinutes"]);

const WEEKDAY_FIELDS = new Set([
  "regularLeaveWeekday",
  "restDayWeekday",
  "weekday",
]);

const NUMERIC_FIELDS = new Set([
  "taxAmount",
  "totalAmount",
  "untaxedAmount",
  "amount",
  "commissionValue",
  "discount",
  "discountValue",
  "eligibleQuantity",
  "inventoryLevel",
  "issueMinSpend",
  "lowStockThreshold",
  "minSubtotal",
  "monthlyAmount",
  "newCustomerCommissionValue",
  "pieceWeight",
  "price",
  "priceAdjustment",
  "requiredQuantity",
  "subtotal",
  "total",
  "unitPrice",
]);

const isTranslatableField = (
  field: string,
): field is keyof typeof FIELD_LABEL_KEYS => field in FIELD_LABEL_KEYS;

const isAttendanceField = (
  field: string,
): field is keyof typeof ATTENDANCE_FIELD_LABEL_KEYS =>
  field in ATTENDANCE_FIELD_LABEL_KEYS;

const isCouponField = (
  field: string,
): field is keyof typeof COUPON_FIELD_LABEL_KEYS =>
  field in COUPON_FIELD_LABEL_KEYS;

const getTargetLabel = (
  label: AuditLogResponse["resourceLabel"],
  locale: Locale,
): string =>
  typeof label === "string" ? label : localize(label ?? undefined, locale);

const sortChanges = (changes: AuditLogResponse["changes"]) =>
  Object.entries(changes).sort(
    ([a], [b]) =>
      (FIELD_RANK.get(a) ?? FIELD_RANK.size) -
      (FIELD_RANK.get(b) ?? FIELD_RANK.size),
  );

const isLocalizedField = (
  value: object,
  field: string,
): value is LocalizedText =>
  LOCALIZED_FIELDS.has(field) &&
  Object.entries(value).every(
    ([key, text]) => LOCALES.has(key) && typeof text === "string",
  );

interface AuditLogsProps {
  ancestorId?: string;
  filterField?: AuditLogFilterField;
  filterOperator?: FilterOperator;
  filterValue?: string;
  includeDescendants?: boolean;
  ingredient?: Ingredient;
  joinedOrganizations?: Pick<Organization, "id" | "slug">[];
  loading?: boolean;
  logs?: AuditLogResponse[];
  organization?: Organization;
  organizations?: OrganizationResponse[];
  page?: number;
  pageSize?: number;
  quickFilterValue?: string;
  resource?: AuditResource;
  resourceId?: string;
  rowCount?: number;
  sortBy?: AuditLogSortField;
  sortDirection?: SortDirection;
}

const AuditLogs = ({
  ancestorId,
  filterField,
  filterOperator,
  filterValue,
  includeDescendants,
  ingredient,
  joinedOrganizations,
  loading = false,
  logs: initialLogs = [],
  organization,
  organizations = [],
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
  quickFilterValue,
  resource,
  resourceId,
  rowCount: initialRowCount = 0,
  sortBy,
  sortDirection,
}: AuditLogsProps) => {
  const {
    filterModel,
    handleFilterModelChange,
    handlePaginationModelChange,
    handleSortModelChange,
    paginationModel,
    setPaginationModel,
    sortModel,
  } = useDataGridQueryState({
    filterField,
    filterOperator,
    filterValue,
    page,
    pageSize,
    quickFilterValue,
    sortBy,
    sortDirection,
  });

  const apiRef = useGridApiRef();

  const format = useFormatter();

  const locale = useLocale();

  const searchParams = useSearchParams();
  const [actorId, setActorId] = useState(searchParams.get("actorId") ?? "");

  const tAttendance = useTranslations("attendance");
  const tAudit = useTranslations("audit");
  const tCommon = useTranslations("common");
  const tCoupons = useTranslations("coupons");
  const tInventory = useTranslations("inventory");

  const stringFilterOperators = useStringFilterOperators();
  const enumFilterOperators = useEnumFilterOperators();
  const dateFilterOperators = useDateFilterOperators();

  const hasResourceColumn = !resource || !!includeDescendants;

  const enumOptions = useMemo(
    () =>
      getAuditLogEnumOptions(tAudit, tCommon, hasResourceColumn, organizations),
    [organizations, hasResourceColumn, tAudit, tCommon],
  );
  const valueLabels = useAuditLogValueLabels();
  const objectLabels = useAuditLogObjectLabels();

  const updateQuery = useUpdateQuery();

  const {
    data: { data: logs, total: rowCount } = {
      data: initialLogs,
      total: initialRowCount,
    },
    isValidating,
  } = useSWR(
    !loading && [
      getAuditLogsPath(organization?.slug),
      resource,
      resourceId,
      ancestorId,
      includeDescendants,
      actorId,
      filterModel.items[0]?.field,
      filterModel.items[0]?.operator,
      filterModel.items[0]?.value,
      filterModel.quickFilterValues,
      paginationModel.page,
      paginationModel.pageSize,
      sortModel,
    ],
    ([path]) => {
      const params = getDataGridSearchParams(
        paginationModel,
        filterModel,
        sortModel,
        enumOptions,
      );
      if (resource) params.set("resource", resource);
      if (resourceId) params.set("resourceId", resourceId);
      if (ancestorId) params.set("ancestorId", ancestorId);
      if (includeDescendants) params.set("includeDescendants", "true");
      if (actorId) params.set("actorId", actorId);

      return fetcher<AuditLogListResponse>(`${path}?${params.toString()}`);
    },
    {
      fallbackData: { data: initialLogs, total: initialRowCount },
      keepPreviousData: true,
      onSuccess: () => {
        setTimeout(() => {
          apiRef.current?.autosizeColumns(autosizeOptions);
        }, 0);
      },
    },
  );

  const handleActorIdChange = useCallback(
    (newActorId: string) => {
      setActorId(newActorId);
      setPaginationModel((previous) => ({ ...previous, page: 0 }));

      updateQuery({ actorId: newActorId, page: "1" });
    },
    [setPaginationModel, updateQuery],
  );

  const getValueText = useMemo(() => {
    const toText = (
      field: string,
      value: unknown,
      row: AuditLogResponse,
    ): string => {
      if (value === null || value === undefined || value === "")
        return tAudit("value.empty");

      if (typeof value === "boolean")
        return tAudit(value ? "value.true" : "value.false");

      if (typeof value === "string") {
        const snapshot = row.changeLabels?.[field]?.[value];
        if (snapshot) return getTargetLabel(snapshot, locale);

        if (DATE_FIELDS.has(`${row.resource}.${field}`))
          return format.dateTime(new Date(value), "date");

        if (
          TIMESTAMP_FIELDS.has(field) ||
          TIMESTAMP_FIELDS.has(`${row.resource}.${field}`)
        )
          return format.dateTime(new Date(value), "short");

        if (DATE_FIELDS.has(field))
          return format.dateTime(new Date(value), "date");

        if (ingredient && STOCK_FIELDS.has(field))
          return formatStock(Number(value), ingredient, {
            format,
            tCommon,
            tInventory,
          });

        return NUMERIC_FIELDS.has(field)
          ? format.number(Number(value))
          : (valueLabels[`${row.resource}.${field}`]?.[value] ??
              valueLabels[field]?.[value] ??
              value);
      }

      if (typeof value === "number" && MINUTE_FIELDS.has(field))
        return formatLeaveDuration(tAttendance, value, false);

      if (typeof value === "number" && WEEKDAY_FIELDS.has(field))
        return format.dateTime(weekdayDate(value), "weekdayLong");

      if (
        typeof value === "number" &&
        field === "occupationalExperienceRateMicros"
      )
        return format.number(value / 1000000, {
          maximumFractionDigits: 6,
          style: "percent",
        });

      if (Array.isArray(value))
        return value.length
          ? format.list(value.map((item) => toText(field, item, row)))
          : tAudit("value.empty");

      if (typeof value === "object") {
        if (isRedactedValue(value)) return tAudit("value.redacted");

        if (isLocalizedField(value, field)) return localize(value, locale);

        const labels = objectLabels[field];
        const entries = Object.entries(value)
          .filter(
            ([, item]) => item !== null && item !== undefined && item !== "",
          )
          .map(
            ([key, item]) =>
              `${labels?.[key] ?? key}: ${toText(key, item, row)}`,
          );

        return entries.length
          ? entries.join(tCommon("delimiter"))
          : tAudit("value.empty");
      }

      return String(value);
    };

    return toText;
  }, [
    format,
    ingredient,
    locale,
    objectLabels,
    tAttendance,
    tAudit,
    tCommon,
    tInventory,
    valueLabels,
  ]);

  const getFieldLabel = useCallback(
    (field: string, row: AuditLogResponse) => {
      if (row.resource === "coupon" && isCouponField(field))
        return tCoupons(COUPON_FIELD_LABEL_KEYS[field]);

      const scopedField = `${row.resource}.${field}`;

      return isAttendanceField(scopedField)
        ? tAttendance(ATTENDANCE_FIELD_LABEL_KEYS[scopedField])
        : isTranslatableField(scopedField)
          ? tAudit(FIELD_LABEL_KEYS[scopedField])
          : isTranslatableField(field)
            ? tAudit(FIELD_LABEL_KEYS[field])
            : isAttendanceField(field)
              ? tAttendance(ATTENDANCE_FIELD_LABEL_KEYS[field])
              : field;
    },
    [tAttendance, tAudit, tCoupons],
  );

  const columns = useMemo<GridColDef[]>(
    () => [
      ...(!organization
        ? [
            {
              field: "organizationId",
              filterOperators: enumFilterOperators,
              headerName: tAudit("organization"),
              type: "singleSelect" as const,
              valueGetter: (value: string | null) =>
                value ?? PLATFORM_ORGANIZATION_ID,
              valueOptions: enumOptions.organizationId,
            },
          ]
        : []),
      {
        field: "actorName",
        filterOperators: stringFilterOperators,
        headerName: tAudit("actor"),
        renderCell: ({
          row,
          value,
        }: GridRenderCellParams<AuditLogResponse, string | null>) => (
          <ChangesStack direction="row">
            {value || <EmptyCell />}
            {row.actorId && !actorId && (
              <Tooltip title={tAudit("actorFilter.apply")}>
                <IconButton
                  onClick={(event) => {
                    event.stopPropagation();

                    if (row.actorId) handleActorIdChange(row.actorId);
                  }}
                  size="small"
                >
                  <FilterAlt fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
          </ChangesStack>
        ),
      },
      {
        field: "actorEmail",
        filterOperators: stringFilterOperators,
        headerName: tAudit("actorEmail"),
        renderCell: renderEmptyableCell,
      },
      {
        field: "action",
        filterOperators: enumFilterOperators,
        headerName: tAudit("action.label"),
        type: "singleSelect",
        valueOptions: enumOptions.action,
        renderCell: ({ row }: GridRenderCellParams<AuditLogResponse>) => (
          <Chip
            color={ACTION_COLORS[row.action]}
            label={tAudit(`action.${row.action}`)}
            size="small"
          />
        ),
      },
      ...(hasResourceColumn
        ? [
            {
              field: "resource",
              filterOperators: enumFilterOperators,
              headerName: tAudit("resource.label"),
              type: "singleSelect" as const,
              valueOptions: enumOptions.resource,
            },
            {
              field: "resourceLabel",
              filterable: false,
              headerName: tAudit("target"),
              renderCell: ({ row }: GridRenderCellParams<AuditLogResponse>) => {
                const label = getTargetLabel(row.resourceLabel, locale);
                const href = getAuditLogHref(
                  row.resource,
                  row.resourceId,
                  row.ancestorIds ?? [],
                  row.action,
                );
                const targetOrganization = joinedOrganizations?.find(
                  ({ id }) => id === row.organizationId,
                );
                const canOpenTarget = joinedOrganizations
                  ? !row.organizationId ||
                    ADMIN_SCOPE_AUDIT_RESOURCES.includes(row.resource) ||
                    targetOrganization
                  : !PLATFORM_ADMIN_AUDIT_RESOURCES.includes(row.resource);

                return label && href && canOpenTarget ? (
                  <MuiLink
                    href={getHref(href, {
                      ...DEFAULT_PAGINATION_QUERY,
                      organization:
                        targetOrganization?.slug ??
                        searchParams.get("organization"),
                    })}
                  >
                    {label}
                  </MuiLink>
                ) : (
                  label || <EmptyCell />
                );
              },
              sortable: false,
              valueFormatter: (value: AuditLogResponse["resourceLabel"]) =>
                getTargetLabel(value, locale),
            },
          ]
        : []),
      {
        field: "changes",
        filterable: false,
        headerName: tAudit("changes"),
        renderCell: ({ row }: GridRenderCellParams<AuditLogResponse>) => (
          <ChangesStack
            direction="row"
            divider={<StyledDivider flexItem orientation="vertical" />}
          >
            {sortChanges(row.changes).map(([field, change]) => {
              const label = getFieldLabel(field, row);

              const renderValue = (
                value: unknown,
                state?: "previous" | "removed",
              ) =>
                isImageValue(field, value) ? (
                  <ChangeImage
                    alt={tAudit("value.image")}
                    dimmed={!!state}
                    src={value}
                  />
                ) : isUrlValue(value) ? (
                  <StyledLink
                    color={state ? "textDisabled" : undefined}
                    href={value}
                    rel="noopener"
                    removed={state === "removed"}
                    target="_blank"
                    variant="caption"
                  >
                    {value}
                  </StyledLink>
                ) : (
                  <StyledTypography
                    color={state ? "textDisabled" : undefined}
                    removed={state === "removed"}
                    variant="caption"
                  >
                    {getValueText(field, value, row)}
                  </StyledTypography>
                );

              return (
                <ChangeRowStack direction="row" key={field}>
                  <Typography color="textSecondary" variant="caption">
                    {label}
                  </Typography>
                  {row.action === "delete" ? (
                    renderValue(change.before, "removed")
                  ) : row.action !== "update" || !("before" in change) ? (
                    renderValue(change.after)
                  ) : (
                    <>
                      {renderValue(change.before, "previous")}
                      <Typography color="textSecondary" variant="caption">
                        →
                      </Typography>
                      {renderValue(change.after)}
                    </>
                  )}
                </ChangeRowStack>
              );
            })}
          </ChangesStack>
        ),
        sortable: false,
        valueFormatter: (
          value: AuditLogResponse["changes"],
          row: AuditLogResponse,
        ) => {
          const toText = (field: string, item: unknown) =>
            isImageValue(field, item)
              ? tAudit("value.image")
              : getValueText(field, item, row);

          return sortChanges(value)
            .map(([field, change]) => {
              const label = getFieldLabel(field, row);

              return row.action === "delete"
                ? `${label}: ${toText(field, change.before)}`
                : row.action !== "update" || !("before" in change)
                  ? `${label}: ${toText(field, change.after)}`
                  : `${label}: ${toText(field, change.before)} → ${toText(field, change.after)}`;
            })
            .join("; ");
        },
      },
      {
        field: "createdAt",
        filterOperators: dateFilterOperators,
        headerName: tAudit("createdAt"),
        valueFormatter: (value: string) =>
          format.dateTime(new Date(value), "short"),
      },
    ],
    [
      actorId,
      dateFilterOperators,
      enumFilterOperators,
      enumOptions,
      format,
      getFieldLabel,
      getValueText,
      handleActorIdChange,
      hasResourceColumn,
      joinedOrganizations,
      locale,
      organization,
      searchParams,
      stringFilterOperators,
      tAudit,
    ],
  );

  const actorLog = logs.find((log) => log.actorId === actorId);

  return (
    <DataGrid
      {...DATA_GRID_PROPS}
      apiRef={apiRef}
      columns={columns}
      filterMode="server"
      filterModel={filterModel}
      loading={loading || isValidating}
      onFilterModelChange={handleFilterModelChange}
      onPaginationModelChange={handlePaginationModelChange}
      onSortModelChange={handleSortModelChange}
      pageSizeOptions={getPageSizeOptions(paginationModel.pageSize)}
      paginationMode="server"
      paginationModel={paginationModel}
      rowCount={rowCount}
      rows={logs}
      sortingMode="server"
      sortModel={sortModel}
      slotProps={{
        ...DATA_GRID_PROPS.slotProps,
        toolbar: {
          action: actorId ? (
            <Chip
              label={tAudit("actorFilter.label", {
                actor: actorLog?.actorName || actorLog?.actorEmail || actorId,
              })}
              onDelete={() => handleActorIdChange("")}
              size="small"
            />
          ) : undefined,
          exportDateField: "createdAt",
        },
      }}
    />
  );
};

export default AuditLogs;
