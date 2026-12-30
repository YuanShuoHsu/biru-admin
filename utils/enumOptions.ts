import type { useTranslations } from "next-intl";

import { BASE_UNIT_CODES } from "@/constants/inventory";
import { PLATFORM_ORGANIZATION_ID } from "@/constants/organizations";

import {
  attendanceAnnualLeaveSettlementValues,
  attendanceDayKindValues,
  attendanceEmployeeStatusValues,
  attendanceEmploymentTypeValues,
  attendanceLegalStatusValues,
  attendanceParentalReturnStatusValues,
  attendanceRequestKindValues,
  attendanceRequestStatusValues,
  attendanceWorkPermitStatusValues,
  auditActionValues,
  auditResourceValues,
  cashDeviceEventTypeValues,
  cashDeviceStatusValues,
  couponDiscountTypeValues,
  couponIssueTriggerValues,
  couponRecipientStatusValues,
  couponScopeValues,
  deletedRecordTableValues,
  foodHygieneStatusValues,
  inventoryTransactionReasonValues,
  inventoryTransferDirectionValues,
  inventoryTransferStatusValues,
  invoiceStatusValues,
  invoiceTypeValues,
  itemAvailabilityValues,
  menuEngineeringCategoryValues,
  operatingCostCategoryValues,
  orderModeValues,
  orderResponseDtoModeValues,
  orderResponseDtoOrderStatusValues,
  orderResponseDtoPaymentMethodValues,
  organizationPointTransactionDtoTypeValues,
  payrollEarningCategoryValues,
  payrollStatementStatusValues,
  prepaidIssueStatusValues,
  paymentTermsValues,
  purchaseOrderStatusValues,
  supplierBillStatusValues,
  supplierPaymentMethodValues,
  servingTemperatureValues,
  sweetnessValues,
  statutoryLeaveKindValues,
  userCouponSourceValues,
  userRoleValues,
  waitlistTicketStatusValues,
  wasteReasonValues,
} from "@/types/api";
import {
  quantBotExecutorValues,
  quantBotModeValues,
  quantBotStatusValues,
  quantBotTypeValues,
} from "@/types/quantApi";
import type { OrganizationResponse } from "@/types/organizations";

import { getOrganizationLabel } from "@/utils/organizations";

export const getAuditLogEnumOptions = (
  tAudit: ReturnType<typeof useTranslations<"audit">>,
  tCommon: ReturnType<typeof useTranslations<"common">>,
  hasResourceColumn: boolean,
  organizations: OrganizationResponse[],
) => ({
  action: auditActionValues.map((value) => ({
    label: tAudit(`action.${value}`),
    value,
  })),
  organizationId: organizations.length
    ? [
        { label: tAudit("platform"), value: PLATFORM_ORGANIZATION_ID },
        ...organizations.map((organization) => ({
          label: getOrganizationLabel(tCommon, organization),
          value: organization.id,
        })),
      ]
    : [],
  resource: hasResourceColumn
    ? auditResourceValues.map((value) => ({
        label: tAudit(`resource.${value}`),
        value,
      }))
    : [],
});

export const getAdminEnumOptions = (
  tAdmins: ReturnType<typeof useTranslations<"admins">>,
) => ({
  banned: [
    { label: tAdmins("status.banned"), value: "true" },
    { label: tAdmins("status.active"), value: "false" },
  ],
  emailSubscribed: [
    { label: tAdmins("emailSubscribed.subscribed"), value: "true" },
    { label: tAdmins("emailSubscribed.unsubscribed"), value: "false" },
  ],
  emailVerified: [
    { label: tAdmins("emailVerified.verified"), value: "true" },
    { label: tAdmins("emailVerified.unverified"), value: "false" },
  ],
  role: userRoleValues.map((value) => ({
    label: tAdmins(`role.${value}`),
    value,
  })),
});

export const getBannerEnumOptions = (
  tBanners: ReturnType<typeof useTranslations<"banners">>,
) => ({
  isActive: [
    { label: tBanners("isActive.active"), value: "true" },
    { label: tBanners("isActive.inactive"), value: "false" },
  ],
  status: (["live", "scheduled", "ended"] as const).map((value) => ({
    label: tBanners(`status.${value}`),
    value,
  })),
});

export const getStorePhotoEnumOptions = (
  tStorePhotos: ReturnType<typeof useTranslations<"storePhotos">>,
) => ({
  isActive: [
    { label: tStorePhotos("isActive.active"), value: "true" },
    { label: tStorePhotos("isActive.inactive"), value: "false" },
  ],
});

export const getCouponEnumOptions = (
  tCoupons: ReturnType<typeof useTranslations<"coupons">>,
  tCommon: ReturnType<typeof useTranslations<"common">>,
  organizations: OrganizationResponse[],
) => ({
  applicableOrganizationIds: [
    { label: tCoupons("organizationScope.all"), value: "all" },
    ...organizations.map((organization) => ({
      label: getOrganizationLabel(tCommon, organization),
      value: organization.id,
    })),
  ],
  discountType: couponDiscountTypeValues.map((value) => ({
    label: tCoupons(`discountType.${value}`),
    value,
  })),
  distribution: [
    { label: tCoupons("isPublic.label"), value: "isPublic" },
    { label: tCoupons("isClaimable.label"), value: "isClaimable" },
    ...couponIssueTriggerValues.map((value) => ({
      label: tCoupons(`issueTrigger.${value}`),
      value,
    })),
  ],
  isActive: [
    { label: tCoupons("isActive.active"), value: "true" },
    { label: tCoupons("isActive.inactive"), value: "false" },
  ],
  scope: couponScopeValues.map((value) => ({
    label: tCoupons(`scope.${value}`),
    value,
  })),
});

export const getCouponRecipientEnumOptions = (
  tCoupons: ReturnType<typeof useTranslations<"coupons">>,
) => ({
  source: userCouponSourceValues.map((value) => ({
    label: tCoupons(`source.${value}`),
    value,
  })),
  usedAt: couponRecipientStatusValues.map((value) => ({
    label: tCoupons(`recipients.${value}`),
    value,
  })),
});

export const getPrepaidPurchaseEnumOptions = (
  tPrepaid: ReturnType<typeof useTranslations<"prepaid">>,
) => ({
  issueStatus: prepaidIssueStatusValues.map((value) => ({
    label: tPrepaid(`purchases.issueStatus.${value}`),
    value,
  })),
});

export const getDeletedRecordEnumOptions = (
  tDeletedRecords: ReturnType<typeof useTranslations<"deletedRecords">>,
) => ({
  tableName: deletedRecordTableValues.map((value) => ({
    label: tDeletedRecords(`table.${value}`),
    value,
  })),
});

export const getMenuEnumOptions = (
  tCatalog: ReturnType<typeof useTranslations<"catalog">>,
  tMenus: ReturnType<typeof useTranslations<"menus">>,
  tOrder: ReturnType<typeof useTranslations<"order">>,
) => ({
  availability: itemAvailabilityValues.map((value) => ({
    label: tMenus(`availability.options.${value}`),
    value,
  })),
  availableModes: orderModeValues.map((value) => ({
    label: tOrder(`mode.${value}.label`),
    value,
  })),
  discontinued: [
    { label: tCatalog("items.discontinued.options.true"), value: "true" },
  ],
  exclusive: [
    { label: tCatalog("sections.scope.exclusive"), value: "true" },
    { label: tCatalog("sections.scope.brand"), value: "false" },
  ],
  listed: (["true", "false"] as const).map((value) => ({
    label: tMenus(`listings.listed.options.${value}`),
    value,
  })),
  servingTemperatures: servingTemperatureValues.map((value) => ({
    label: tMenus(`items.servingTemperatures.options.${value}`),
    value,
  })),
  sweetness: sweetnessValues.map((value) => ({
    label: tMenus(`items.sweetness.options.${value}`),
    value,
  })),
});

export const getOrderEnumOptions = (
  tOrder: ReturnType<typeof useTranslations<"order">>,
  tOrders: ReturnType<typeof useTranslations<"orders">>,
) => ({
  mode: orderResponseDtoModeValues.map((value) => ({
    label: tOrder(`mode.${value}.label`),
    value,
  })),
  orderStatus: orderResponseDtoOrderStatusValues.map((value) => ({
    label: tOrders(`status.${value}`),
    value,
  })),
  paymentMethod: orderResponseDtoPaymentMethodValues.map((value) => ({
    label: tOrder(`checkout.payment.${value}`),
    value,
  })),
  invoiceType: invoiceTypeValues.map((value) => ({
    label: tOrder(`checkout.invoice.${value}`),
    value,
  })),
  invoiceStatus: invoiceStatusValues
    .filter((value) => value !== "voided")
    .map((value) => ({
      label: tOrders(`invoiceStatusValue.${value}`),
      value,
    })),
});

export const getIngredientEnumOptions = (
  tInventory: ReturnType<typeof useTranslations<"inventory">>,
) => ({
  unitCode: [...new Set(Object.values(BASE_UNIT_CODES))].map((value) => ({
    label: tInventory(`units.${value}`),
    value,
  })),
});

export const getInventoryTransactionEnumOptions = (
  tInventory: ReturnType<typeof useTranslations<"inventory">>,
) => ({
  reason: inventoryTransactionReasonValues.map((value) => ({
    label: tInventory(`transactions.reason.options.${value}`),
    value,
  })),
  wasteReason: wasteReasonValues.map((value) => ({
    label: tInventory(`transactions.wasteReason.options.${value}`),
    value,
  })),
});

export const getInventoryTransferEnumOptions = (
  tInventory: ReturnType<typeof useTranslations<"inventory">>,
) => ({
  direction: inventoryTransferDirectionValues.map((value) => ({
    label: tInventory(`transfers.direction.options.${value}`),
    value,
  })),
  status: inventoryTransferStatusValues.map((value) => ({
    label: tInventory(`transfers.status.options.${value}`),
    value,
  })),
});

export const getPurchaseOrderEnumOptions = (
  tInventory: ReturnType<typeof useTranslations<"inventory">>,
) => ({
  status: purchaseOrderStatusValues.map((value) => ({
    label: tInventory(`purchaseOrders.status.options.${value}`),
    value,
  })),
});

export const getSupplierBillEnumOptions = (
  tInventory: ReturnType<typeof useTranslations<"inventory">>,
) => ({
  paymentMethod: supplierPaymentMethodValues.map((value) => ({
    label: tInventory(`supplierBills.paymentMethod.options.${value}`),
    value,
  })),
  status: supplierBillStatusValues.map((value) => ({
    label: tInventory(`supplierBills.status.options.${value}`),
    value,
  })),
});

export const getSupplierEnumOptions = (
  tInventory: ReturnType<typeof useTranslations<"inventory">>,
) => ({
  paymentTerms: paymentTermsValues.map((value) => ({
    label: tInventory(`suppliers.paymentTerms.options.${value}`),
    value,
  })),
});

export const getPointTransactionEnumOptions = (
  tAuth: ReturnType<typeof useTranslations<"auth">>,
) => ({
  type: organizationPointTransactionDtoTypeValues.map((value) => ({
    label: tAuth(`points.type.${value}`),
    value,
  })),
});

export const getAttendanceDayKindEnumOptions = (
  tAttendance: ReturnType<typeof useTranslations<"attendance">>,
) => ({
  dayKind: attendanceDayKindValues.map((value) => ({
    label: tAttendance(`dayKind.options.${value}`),
    value,
  })),
});

export const getAttendanceRequestEnumOptions = (
  tAttendance: ReturnType<typeof useTranslations<"attendance">>,
) => ({
  kind: attendanceRequestKindValues.map((value) => ({
    label: tAttendance(`kind.options.${value}`),
    value,
  })),
  status: attendanceRequestStatusValues.map((value) => ({
    label: tAttendance(`status.options.${value}`),
    value,
  })),
});

export const getAttendanceEmployeeEnumOptions = (
  tAttendance: ReturnType<typeof useTranslations<"attendance">>,
) => ({
  employmentType: attendanceEmploymentTypeValues.map((value) => ({
    label: tAttendance(`employmentType.options.${value}`),
    value,
  })),
  legalStatus: attendanceLegalStatusValues.map((value) => ({
    label: tAttendance(`legalStatus.options.${value}`),
    value,
  })),
  status: attendanceEmployeeStatusValues.map((value) => ({
    label: tAttendance(`employeeStatus.options.${value}`),
    value,
  })),
  workPermitStatus: attendanceWorkPermitStatusValues.map((value) => ({
    label: tAttendance(`workPermits.${value}`),
    value,
  })),
  healthCheckStatus: foodHygieneStatusValues.map((value) => ({
    label: tAttendance(`healthChecks.status.options.${value}`),
    value,
  })),
  hygieneTrainingStatus: foodHygieneStatusValues.map((value) => ({
    label: tAttendance(`hygieneTrainings.status.options.${value}`),
    value,
  })),
});

export const getAttendanceLeaveTypeNameEnumOptions = (
  tAttendance: ReturnType<typeof useTranslations<"attendance">>,
) => ({
  leaveTypeStatutoryKind: statutoryLeaveKindValues
    .filter((value) => value !== "custom")
    .map((value) => ({
      label: tAttendance(`statutoryKind.names.${value}`),
      value,
    })),
});

export const getPayrollEarningTypeEnumOptions = (
  tAttendance: ReturnType<typeof useTranslations<"attendance">>,
) => ({
  category: payrollEarningCategoryValues.map((value) => ({
    label: tAttendance(`earningCategory.options.${value}`),
    value,
  })),
});

export const getAttendanceLeaveTypeEnumOptions = (
  tAttendance: ReturnType<typeof useTranslations<"attendance">>,
) => ({
  statutoryKind: statutoryLeaveKindValues.map((value) => ({
    label: tAttendance(`statutoryKind.options.${value}`),
    value,
  })),
});

export const getAttendanceAnnualLeaveNoticeEnumOptions = (
  tAttendance: ReturnType<typeof useTranslations<"attendance">>,
) => ({
  settlement: attendanceAnnualLeaveSettlementValues.map((value) => ({
    label: tAttendance(`annualLeaveNotices.settlements.${value}`),
    value,
  })),
});

export const getAttendanceParentalReturnEnumOptions = (
  tAttendance: ReturnType<typeof useTranslations<"attendance">>,
) => ({
  status: attendanceParentalReturnStatusValues.map((value) => ({
    label: tAttendance(`status.options.${value}`),
    value,
  })),
});

export const getPayrollStatementEnumOptions = (
  tAttendance: ReturnType<typeof useTranslations<"attendance">>,
) => ({
  status: payrollStatementStatusValues.map((value) => ({
    label: tAttendance(`payrollStatus.options.${value}`),
    value,
  })),
});

export const getQuantBotEnumOptions = (
  tBots: ReturnType<typeof useTranslations<"quant.bots">>,
) => ({
  executor: quantBotExecutorValues.map((value) => ({
    label: tBots(`executors.${value}.label`),
    value,
  })),
  mode: quantBotModeValues.map((value) => ({
    label: tBots(`modes.${value}`),
    value,
  })),
  // 建立後尚未啟動的機器人由後端回報為 notStarted
  status: (["notStarted", ...quantBotStatusValues] as const).map((value) => ({
    label: tBots(`statuses.${value}`),
    value,
  })),
  type: quantBotTypeValues.map((value) => ({
    label: tBots(`types.${value}`),
    value,
  })),
});

export const getWaitlistEnumOptions = (
  tWaitlist: ReturnType<typeof useTranslations<"waitlist">>,
) => ({
  status: waitlistTicketStatusValues.map((value) => ({
    label: tWaitlist(`status.${value}`),
    value,
  })),
});

export const getCashDeviceEnumOptions = (
  tCashDevices: ReturnType<typeof useTranslations<"cashDevices">>,
) => ({
  status: cashDeviceStatusValues.map((value) => ({
    label: tCashDevices(`status.${value}`),
    value,
  })),
});

export const getCashDeviceEventEnumOptions = (
  tCashDevices: ReturnType<typeof useTranslations<"cashDevices">>,
) => ({
  type: cashDeviceEventTypeValues.map((value) => ({
    label: tCashDevices(`events.type.${value}`),
    value,
  })),
});

export const getOperatingCostEnumOptions = (
  tReports: ReturnType<typeof useTranslations<"reports">>,
) => ({
  category: operatingCostCategoryValues.map((value) => ({
    label: tReports(`operatingCosts.category.options.${value}`),
    value,
  })),
});

export const getMenuEngineeringEnumOptions = (
  tReports: ReturnType<typeof useTranslations<"reports">>,
) => ({
  category: menuEngineeringCategoryValues.map((value) => ({
    label: tReports(`menuEngineering.category.${value}`),
    value,
  })),
});
