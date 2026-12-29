import {
  createAuditLogsPage,
  generateAuditLogsMetadata,
} from "@/components/AuditLogsPage";

export const generateMetadata = generateAuditLogsMetadata;

export default createAuditLogsPage<{ partnerId: string }>({
  adminScope: true,
  resolveTarget: ({ partnerId }) => ({
    href: `/partners/list/${partnerId}/audit-logs`,
    resourceId: partnerId,
  }),
  resource: "partner",
});
