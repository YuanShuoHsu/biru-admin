import {
  createAuditLogsPage,
  generateAuditLogsMetadata,
} from "@/components/AuditLogsPage";

export const generateMetadata = generateAuditLogsMetadata;

export default createAuditLogsPage<{ partnerCommissionPlanId: string }>({
  adminScope: true,
  resolveTarget: ({ partnerCommissionPlanId }) => ({
    href: `/partners/plans/${partnerCommissionPlanId}/audit-logs`,
    resourceId: partnerCommissionPlanId,
  }),
  resource: "partnerCommissionPlan",
});
