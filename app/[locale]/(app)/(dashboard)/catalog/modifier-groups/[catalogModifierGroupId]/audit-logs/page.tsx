import {
  createAuditLogsPage,
  generateAuditLogsMetadata,
} from "@/components/AuditLogsPage";

export const generateMetadata = generateAuditLogsMetadata;

export default createAuditLogsPage<{ catalogModifierGroupId: string }>({
  adminScope: true,
  resolveTarget: ({ catalogModifierGroupId }) => ({
    href: `/catalog/modifier-groups/${catalogModifierGroupId}/audit-logs`,
    resourceId: catalogModifierGroupId,
  }),
  resource: "catalogModifierGroup",
});
