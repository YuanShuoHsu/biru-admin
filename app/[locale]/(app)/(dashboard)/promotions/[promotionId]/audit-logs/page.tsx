import {
  createAuditLogsPage,
  generateAuditLogsMetadata,
} from "@/components/AuditLogsPage";

export const generateMetadata = generateAuditLogsMetadata;

export default createAuditLogsPage<{ promotionId: string }>({
  adminScope: true,
  resolveTarget: ({ promotionId }) => ({
    href: `/promotions/${promotionId}/audit-logs`,
    resourceId: promotionId,
  }),
  resource: "promotion",
});
