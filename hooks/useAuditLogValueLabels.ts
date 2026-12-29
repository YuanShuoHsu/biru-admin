import { useTranslations } from "next-intl";
import { useMemo } from "react";

import {
  attendanceDayKindValues,
  attendanceLegalStatusValues,
  attendanceParentalReturnStatusValues,
  attendanceRequestKindValues,
  attendanceRequestStatusValues,
  attendanceTerminationReasonValues,
  cashDeviceEventTypeValues,
  cashDeviceStatusValues,
  catalogMediaDtoTypeValues,
  checklistItemTypeValues,
  checklistTimingValues,
  couponDiscountTypeValues,
  couponIssueTriggerValues,
  couponScopeValues,
  emailCampaignStatusValues,
  hygieneTrainingCategoryValues,
  invoiceCarrierTypeValues,
  invoicePaymentStatusValues,
  invoiceStatusValues,
  invoiceTypeValues,
  itemAvailabilityValues,
  openShiftStatusValues,
  operatingCostCategoryValues,
  orderFilterFieldValues,
  orderMenuItemResponseDtoSuitableForDietValues,
  orderModeValues,
  orderRefundDtoScopeValues,
  orderResponseDtoPaymentMethodValues,
  orderSortFieldValues,
  orderStatusValues,
  organizationOperatingTypeValues,
  organizationPointTransactionDtoTypeValues,
  organizationTeamMemberResponseDtoRoleValues,
  overtimeRevocationStatusValues,
  partnerCommissionTypeValues,
  partnerPayeeTypeValues,
  payrollEarningCategoryValues,
  payrollStatementStatusValues,
  payrollViolationValues,
  printerPurposeValues,
  paymentTermsValues,
  purchaseOrderSourceValues,
  purchaseOrderStatusValues,
  refundChannelValues,
  refundInvoiceActionValues,
  refundReasonCodeValues,
  refundStatusValues,
  reservationResponseDtoStatusValues,
  rewardBoardValues,
  servingTemperatureLevelValues,
  servingTemperatureValues,
  sortDirectionValues,
  supplierPaymentMethodValues,
  staffBenefitValues,
  statutoryLeaveKindValues,
  sweetnessLevelValues,
  sweetnessValues,
  tabletPurposeValues,
  unitCodeValues,
  userCouponSourceValues,
  userRoleValues,
  waitlistTicketStatusValues,
} from "@/types/api";

import {
  DATE_FILTER_OPERATORS,
  ENUM_FILTER_OPERATORS,
  STRING_FILTER_OPERATORS,
} from "@/constants/dataGrid";
import { routing } from "@/i18n/routing";

const INVITATION_STATUSES = [
  "pending",
  "accepted",
  "rejected",
  "canceled",
] as const;

const RESERVATION_CANCEL_REASONS = [
  "customer",
  "staff",
  "storeClosed",
] as const;

const DATA_GRID_FILTER_OPERATORS = [
  ...new Set([
    ...STRING_FILTER_OPERATORS,
    ...DATE_FILTER_OPERATORS,
    ...ENUM_FILTER_OPERATORS,
  ]),
];

export const useAuditLogValueLabels = () => {
  const tAdmins = useTranslations("admins");
  const tAttendance = useTranslations("attendance");
  const tAudit = useTranslations("audit");
  const tAuth = useTranslations("auth");
  const tCashDevices = useTranslations("cashDevices");
  const tCatalog = useTranslations("catalog");
  const tChecklists = useTranslations("checklists");
  const tCommon = useTranslations("common");
  const tCoupons = useTranslations("coupons");
  const tDataGrid = useTranslations("dataGrid");
  const tEmailCampaigns = useTranslations("emailCampaigns");
  const tInventory = useTranslations("inventory");
  const tMenus = useTranslations("menus");
  const tOrder = useTranslations("order");
  const tOrders = useTranslations("orders");
  const tOrganizations = useTranslations("organizations");
  const tPartners = useTranslations("partners");
  const tReports = useTranslations("reports");
  const tReservations = useTranslations("reservations");
  const tWaitlist = useTranslations("waitlist");

  return useMemo<Record<string, Record<string, string>>>(
    () => ({
      "attendanceRequest.status": Object.fromEntries(
        attendanceRequestStatusValues.map((value) => [
          value,
          tAttendance(`status.options.${value}`),
        ]),
      ),
      "emailCampaign.status": Object.fromEntries(
        emailCampaignStatusValues.map((value) => [
          value,
          tEmailCampaigns(`status.${value}`),
        ]),
      ),
      "parentalReturn.status": Object.fromEntries(
        attendanceParentalReturnStatusValues.map((value) => [
          value,
          tAttendance(`status.options.${value}`),
        ]),
      ),
      "payslip.status": Object.fromEntries(
        payrollStatementStatusValues.map((value) => [
          value,
          tAttendance(`payrollStatus.options.${value}`),
        ]),
      ),
      acknowledgedViolations: Object.fromEntries(
        payrollViolationValues.map((value) => [
          value,
          tAttendance(`errors.${value}`),
        ]),
      ),
      board: Object.fromEntries(
        rewardBoardValues.map((value) => [
          value,
          tReports(`customers.${value}`),
        ]),
      ),
      availability: Object.fromEntries(
        itemAvailabilityValues.map((value) => [
          value,
          tMenus(`availability.options.${value}`),
        ]),
      ),
      availableModes: Object.fromEntries(
        orderModeValues.map((value) => [value, tOrder(`mode.${value}.label`)]),
      ),
      "cashDevice.status": Object.fromEntries(
        cashDeviceStatusValues.map((value) => [
          value,
          tCashDevices(`status.${value}`),
        ]),
      ),
      "cashDevice.type": Object.fromEntries(
        cashDeviceEventTypeValues.map((value) => [
          value,
          tCashDevices(`events.type.${value}`),
        ]),
      ),
      category: Object.fromEntries(
        payrollEarningCategoryValues.map((value) => [
          value,
          tAttendance(`earningCategory.options.${value}`),
        ]),
      ),
      channel: Object.fromEntries(
        refundChannelValues.map((value) => [
          value,
          tOrders(`detail.refunds.channel.${value}`),
        ]),
      ),
      "checklistTemplate.timing": Object.fromEntries(
        checklistTimingValues.map((value) => [
          value,
          tChecklists(`templates.timing.${value}`),
        ]),
      ),
      "checklistTemplate.type": Object.fromEntries(
        checklistItemTypeValues.map((value) => [
          value,
          tChecklists(`templates.items.type.${value}`),
        ]),
      ),
      payeeType: Object.fromEntries(
        partnerPayeeTypeValues.map((value) => [
          value,
          tPartners(`list.payeeType.${value}`),
        ]),
      ),
      commissionType: Object.fromEntries(
        partnerCommissionTypeValues.map((value) => [
          value,
          tPartners(`plans.commissionType.${value}`),
        ]),
      ),
      "coupon.discountType": Object.fromEntries(
        couponDiscountTypeValues.map((value) => [
          value,
          tCoupons(`discountType.${value}`),
        ]),
      ),
      "coupon.issueTrigger": Object.fromEntries(
        couponIssueTriggerValues.map((value) => [
          value,
          tCoupons(`issueTrigger.${value}`),
        ]),
      ),
      "coupon.scope": Object.fromEntries(
        couponScopeValues.map((value) => [value, tCoupons(`scope.${value}`)]),
      ),
      dayKind: Object.fromEntries(
        attendanceDayKindValues.map((value) => [
          value,
          tAttendance(`dayKind.options.${value}`),
        ]),
      ),
      eligibleQuantityUnitCode: Object.fromEntries(
        unitCodeValues.map((value) => [value, tInventory(`units.${value}`)]),
      ),
      fixedSweetnessLevel: Object.fromEntries(
        sweetnessLevelValues.map((value) => [
          value,
          tOrder(`menuItem.sweetnessLevels.${value}`),
        ]),
      ),
      invitationStatus: Object.fromEntries(
        INVITATION_STATUSES.map((value) => [
          value,
          tAudit(`invitationStatus.${value}`),
        ]),
      ),
      "invoice.carrierType": Object.fromEntries(
        invoiceCarrierTypeValues.map((value) => [
          value,
          tOrder(`checkout.invoice.${value}`),
        ]),
      ),
      "invoice.paymentStatus": Object.fromEntries(
        invoicePaymentStatusValues.map((value) => [
          value,
          tAudit(`invoicePaymentStatus.${value}`),
        ]),
      ),
      "invoice.status": Object.fromEntries(
        invoiceStatusValues.map((value) => [
          value,
          tOrders(`invoiceStatusValue.${value}`),
        ]),
      ),
      "invoice.type": Object.fromEntries(
        invoiceTypeValues.map((value) => [
          value,
          tOrder(`checkout.invoice.${value}`),
        ]),
      ),
      invoiceAction: Object.fromEntries(
        refundInvoiceActionValues.map((value) => [
          value,
          tOrders(`detail.refunds.invoiceAction.${value}`),
        ]),
      ),
      kind: Object.fromEntries(
        attendanceRequestKindValues.map((value) => [
          value,
          tAttendance(`kind.options.${value}`),
        ]),
      ),
      legalStatus: Object.fromEntries(
        attendanceLegalStatusValues.map((value) => [
          value,
          tAttendance(`legalStatus.options.${value}`),
        ]),
      ),
      locale: Object.fromEntries(
        routing.locales.map((value) => [value, tCommon(`locales.${value}`)]),
      ),
      memberRole: Object.fromEntries(
        organizationTeamMemberResponseDtoRoleValues.map((value) => [
          value,
          tOrganizations(`members.role.${value}`),
        ]),
      ),
      mode: Object.fromEntries(
        orderModeValues.map((value) => [value, tOrder(`mode.${value}.label`)]),
      ),
      mediaType: Object.fromEntries(
        catalogMediaDtoTypeValues.map((value) => [
          value,
          tCatalog(`media.types.${value}`),
        ]),
      ),
      orderStatus: Object.fromEntries(
        orderStatusValues.map((value) => [value, tOrders(`status.${value}`)]),
      ),
      "hygieneTraining.category": Object.fromEntries(
        hygieneTrainingCategoryValues.map((value) => [
          value,
          tAttendance(`hygieneTrainings.category.options.${value}`),
        ]),
      ),
      "openShift.status": Object.fromEntries(
        openShiftStatusValues.map((value) => [
          value,
          tAttendance(`openShifts.status.${value}`),
        ]),
      ),
      "operatingCost.category": Object.fromEntries(
        operatingCostCategoryValues.map((value) => [
          value,
          tReports(`operatingCosts.category.options.${value}`),
        ]),
      ),
      "order.filterField": Object.fromEntries(
        orderFilterFieldValues.map((value) => [value, tOrders(value)]),
      ),
      "order.filterOperator": Object.fromEntries(
        DATA_GRID_FILTER_OPERATORS.map((value) => [
          value,
          tDataGrid(`toolbar.filter.operator.${value}`),
        ]),
      ),
      "order.sortBy": Object.fromEntries(
        orderSortFieldValues.map((value) => [value, tOrders(value)]),
      ),
      "order.sortDirection": Object.fromEntries(
        sortDirectionValues.map((value) => [
          value,
          tAudit(`sortDirection.${value}`),
        ]),
      ),
      "organization.operatingType": Object.fromEntries(
        organizationOperatingTypeValues.map((value) => [
          value,
          tOrganizations(`operatingType.options.${value}`),
        ]),
      ),
      paymentMethod: Object.fromEntries(
        orderResponseDtoPaymentMethodValues.map((value) => [
          value,
          tOrder(`checkout.payment.${value}`),
        ]),
      ),
      paymentTerms: Object.fromEntries(
        paymentTermsValues.map((value) => [
          value,
          tInventory(`suppliers.paymentTerms.options.${value}`),
        ]),
      ),
      "supplierBill.paymentMethod": Object.fromEntries(
        supplierPaymentMethodValues.map((value) => [
          value,
          tInventory(`supplierBills.paymentMethod.options.${value}`),
        ]),
      ),
      "pointTransaction.type": Object.fromEntries(
        organizationPointTransactionDtoTypeValues.map((value) => [
          value,
          tAuth(`points.type.${value}`),
        ]),
      ),
      "purchaseOrder.source": Object.fromEntries(
        purchaseOrderSourceValues.map((value) => [
          value,
          tAudit(`purchaseOrderSource.${value}`),
        ]),
      ),
      "purchaseOrder.status": Object.fromEntries(
        purchaseOrderStatusValues.map((value) => [
          value,
          tInventory(`purchaseOrders.status.options.${value}`),
        ]),
      ),
      purpose: Object.fromEntries(
        printerPurposeValues.map((value) => [
          value,
          tAudit(`printerPurpose.${value}`),
        ]),
      ),
      "tablet.purpose": Object.fromEntries(
        tabletPurposeValues.map((value) => [
          value,
          tAudit(`tabletPurpose.${value}`),
        ]),
      ),
      source: Object.fromEntries(
        userCouponSourceValues.map((value) => [
          value,
          tCoupons(`source.${value}`),
        ]),
      ),
      reasonCode: Object.fromEntries(
        refundReasonCodeValues.map((value) => [
          value,
          tOrders(`detail.refunds.reasonCode.${value}`),
        ]),
      ),
      recommendedServingTemperatureLevel: Object.fromEntries(
        servingTemperatureLevelValues.map((value) => [
          value,
          tOrder(`menuItem.servingTemperatureLevels.${value}`),
        ]),
      ),
      recommendedSweetnessLevel: Object.fromEntries(
        sweetnessLevelValues.map((value) => [
          value,
          tOrder(`menuItem.sweetnessLevels.${value}`),
        ]),
      ),
      revocationStatus: Object.fromEntries(
        overtimeRevocationStatusValues.map((value) => [
          value,
          tAttendance(`revocationStatus.options.${value}`),
        ]),
      ),
      role: Object.fromEntries(
        userRoleValues.map((value) => [value, tAdmins(`role.${value}`)]),
      ),
      scope: Object.fromEntries(
        orderRefundDtoScopeValues.map((value) => [
          value,
          tOrders(`detail.refunds.scope.${value}`),
        ]),
      ),
      "reservation.cancelReason": Object.fromEntries(
        RESERVATION_CANCEL_REASONS.map((value) => [
          value,
          tReservations(`cancelReason.${value}`),
        ]),
      ),
      "reservation.status": Object.fromEntries(
        reservationResponseDtoStatusValues.map((value) => [
          value,
          tReservations(`status.${value}`),
        ]),
      ),
      servingTemperatures: Object.fromEntries(
        servingTemperatureValues.map((value) => [
          value,
          tMenus(`items.servingTemperatures.options.${value}`),
        ]),
      ),
      status: Object.fromEntries([
        ...waitlistTicketStatusValues.map((value) => [
          value,
          tWaitlist(`status.${value}`),
        ]),
        ...refundStatusValues.map((value) => [
          value,
          tOrders(`detail.refunds.status.${value}`),
        ]),
      ]),
      statutoryKind: Object.fromEntries(
        statutoryLeaveKindValues.map((value) => [
          value,
          tAttendance(`statutoryKind.options.${value}`),
        ]),
      ),
      suitableForDiet: Object.fromEntries(
        orderMenuItemResponseDtoSuitableForDietValues.map((value) => [
          value,
          tOrder(`menuItem.diet.${value}`),
        ]),
      ),
      staffBenefit: Object.fromEntries(
        staffBenefitValues.map((value) => [
          value,
          tCatalog(`sections.staffBenefit.options.${value}`),
        ]),
      ),
      sweetness: Object.fromEntries(
        sweetnessValues.map((value) => [
          value,
          tMenus(`items.sweetness.options.${value}`),
        ]),
      ),
      terminationReason: Object.fromEntries(
        attendanceTerminationReasonValues.map((value) => [
          value,
          tAttendance(`terminationReason.options.${value}`),
        ]),
      ),
      unitCode: Object.fromEntries(
        unitCodeValues.map((value) => [value, tInventory(`units.${value}`)]),
      ),
    }),
    [
      tAdmins,
      tAttendance,
      tAudit,
      tAuth,
      tCashDevices,
      tCatalog,
      tChecklists,
      tCommon,
      tCoupons,
      tDataGrid,
      tEmailCampaigns,
      tInventory,
      tMenus,
      tOrder,
      tOrders,
      tOrganizations,
      tPartners,
      tReports,
      tReservations,
      tWaitlist,
    ],
  );
};
