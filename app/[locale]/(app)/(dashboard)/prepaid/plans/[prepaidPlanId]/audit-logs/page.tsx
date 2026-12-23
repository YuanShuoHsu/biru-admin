import {
  createAuditLogsPage,
  generateAuditLogsMetadata,
} from "@/components/AuditLogsPage";

export const generateMetadata = generateAuditLogsMetadata;

export default createAuditLogsPage<{ prepaidPlanId: string }>({
  adminScope: true,
  resolveTarget: ({ prepaidPlanId }) => ({
    href: `/prepaid/plans/${prepaidPlanId}/audit-logs`,
    resourceId: prepaidPlanId,
  }),
  resource: "prepaidPlan",
});
