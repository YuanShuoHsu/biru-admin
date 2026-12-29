import {
  createAuditLogsPage,
  generateAuditLogsMetadata,
} from "@/components/AuditLogsPage";

export const generateMetadata = generateAuditLogsMetadata;

export default createAuditLogsPage<{ emailCampaignId: string }>({
  adminScope: true,
  resolveTarget: ({ emailCampaignId }) => ({
    href: `/email-campaigns/${emailCampaignId}/audit-logs`,
    resourceId: emailCampaignId,
  }),
  resource: "emailCampaign",
});
