import { cache } from "react";

import { fetcher } from "./fetcher";

import type {
  AuditAction,
  AuditLogFilterField,
  AuditLogListResponse,
  AuditLogSortField,
  AuditResource,
} from "@/types/audit";

import { type GridQuery, getGridSearchParams } from "@/utils/dataGrid";

interface GetAuditLogsQuery
  extends GridQuery<AuditLogFilterField, AuditLogSortField> {
  actorId?: string;
  includeDescendants?: boolean;
}

export const getAuditLogsPath = (organizationSlug?: string) =>
  organizationSlug
    ? `/api/organizations/${organizationSlug}/audit-logs`
    : "/api/audit-logs";

export const ADMIN_SCOPE_AUDIT_RESOURCES: AuditResource[] = [
  "banner",
  "catalogItem",
  "catalogModifier",
  "catalogModifierGroup",
  "catalogSection",
  "emailCampaign",
  "storePhoto",
  "userCoupon",
];

export const PLATFORM_ADMIN_AUDIT_RESOURCES: AuditResource[] = [
  "catalogItem",
  "catalogModifier",
  "catalogModifierGroup",
  "catalogSection",
  "emailCampaign",
];

const ATTENDANCE_AUDIT_LOG_PATHS = {
  employee: "/attendance/settings/employees",
  leaveCase: "/attendance/leave/cases",
  leaveType: "/attendance/leave/leave-types",
  leaveBalance: "/attendance/leave/balances",
  parentalReturn: "/attendance/pending/parental-returns",
  holidaySubstitute: "/attendance/pending/holiday-substitutes",
  attendanceRequest: "/attendance/pending/requests",
  shift: "/attendance/schedule/shifts",
  shiftType: "/attendance/schedule/shift-types",
  payslip: "/attendance/payroll/statements/records",
  earningType: "/attendance/payroll/earning-types",
  taxIdentity: "/attendance/payroll/withholding",
} satisfies Partial<Record<AuditResource, string>>;

export const getAuditLogHref = (
  resource: AuditResource,
  resourceId: string,
  ancestorIds: string[] = [],
  action?: AuditAction,
): string | null => {
  const [rootId] = ancestorIds;

  switch (resource) {
    case "menu":
      return "/menus/audit-logs";
    case "menuSection":
      return rootId ? `/menus/sections/${rootId}/audit-logs` : null;
    case "menuItem":
      return `/menus/listings/${resourceId}/audit-logs`;
    case "menuItemAddOn":
    case "menuItemModifierGroup":
    case "modifierGroup":
      return null;
    case "ingredientIncident":
      return "/inventory/incidents";
    case "modifier":
      return rootId ? `/menus/modifiers/${rootId}/audit-logs` : null;
    case "order":
      return action === "export"
        ? "/orders/list"
        : `/orders/list/${resourceId}/audit-logs`;
    case "invoice":
      return rootId ? `/orders/list/${rootId}/audit-logs` : null;
    case "supplier":
      return `/inventory/suppliers/${resourceId}/audit-logs`;
    case "ingredient":
      return `/inventory/ingredients/${resourceId}/audit-logs`;
    case "recipe": {
      const menuItemId = ancestorIds.at(-1);

      return menuItemId
        ? `/menus/listings/${menuItemId}/ingredients/${resourceId}/audit-logs`
        : null;
    }
    case "storePhoto":
      return `/store-photos/${resourceId}/audit-logs`;
    case "operatingCost":
      return `/reports/operating-costs/${resourceId}/audit-logs`;
    case "coupon":
      return `/coupons/${resourceId}/audit-logs`;
    case "userCoupon":
      return rootId ? `/coupons/${rootId}/audit-logs` : null;
    case "banner":
      return `/banners/${resourceId}/audit-logs`;
    case "partner":
      return `/partners/list/${resourceId}/audit-logs`;
    case "partnerCommissionPlan":
      return `/partners/plans/${resourceId}/audit-logs`;
    case "prepaidPlan":
      return `/prepaid/plans/${resourceId}/audit-logs`;
    case "prepaidSetting":
      return null;
    case "promotion":
      return `/promotions/${resourceId}/audit-logs`;
    case "emailCampaign":
      return `/email-campaigns/${resourceId}/audit-logs`;
    case "catalogSection":
      return `/catalog/sections/${resourceId}/audit-logs`;
    case "catalogItem":
      return rootId
        ? `/catalog/sections/${rootId}/${resourceId}/audit-logs`
        : null;
    case "catalogModifierGroup":
      return `/catalog/modifier-groups/${resourceId}/audit-logs`;
    case "catalogModifier":
      return rootId
        ? `/catalog/modifier-groups/${rootId}/${resourceId}/audit-logs`
        : null;
    case "reservation":
      return `/reservations/${resourceId}/audit-logs`;
    case "waitlistTicket":
      return `/waitlist/list/${resourceId}/audit-logs`;
    case "orderReview":
      return "/orders/reviews";
    case "employee":
    case "leaveCase":
    case "leaveType":
    case "leaveBalance":
    case "parentalReturn":
    case "holidaySubstitute":
    case "attendanceRequest":
    case "shift":
    case "shiftType":
    case "payslip":
    case "earningType":
    case "taxIdentity":
      return action === "export"
        ? null
        : `${ATTENDANCE_AUDIT_LOG_PATHS[resource]}/${resourceId}/audit-logs`;
    case "announcement":
    case "cashDevice":
    case "catalogItemModifierGroup":
    case "catalogItemAddOn":
    case "catalogItemComboGroup":
    case "checklistTemplate":
    case "organization":
    case "member":
    case "invitation":
    case "user":
    case "team":
    case "customerRewardSetting":
    case "referralSetting":
    case "pointSetting":
    case "diningRules":
    case "pointTransaction":
    case "equipment":
    case "equipmentMaintenanceTask":
    case "equipmentMaintenanceLog":
    case "attendanceAvailability":
    case "shiftDraft":
    case "openShift":
    case "attendanceSetting":
    case "healthCheck":
    case "hygieneTraining":
    case "leaveDeferral":
    case "parentalChild":
    case "payrollTerm":
    case "withholdingUnit":
    case "withholdingCertificate":
    case "purchaseOrder":
    case "supplierBill":
    case "kitchenStation":
    case "tablet":
      return null;
  }
};

export const getAuditLogs = cache(
  async (
    organizationSlug: string | undefined,
    resource: AuditResource | undefined,
    resourceId: string | undefined,
    ancestorId: string | undefined,
    { actorId, includeDescendants, ...query }: GetAuditLogsQuery = {},
    init?: RequestInit,
  ) => {
    const params = getGridSearchParams(query);
    for (const [key, value] of Object.entries({
      resource,
      resourceId,
      ancestorId,
      actorId,
    }))
      if (value) params.set(key, value);
    if (includeDescendants) params.set("includeDescendants", "true");

    const result = await fetcher<AuditLogListResponse>(
      `${getAuditLogsPath(organizationSlug)}?${params.toString()}`,
      init,
    );

    return {
      logs: Array.isArray(result.data) ? result.data : [],
      total: result.total || 0,
    };
  },
);
