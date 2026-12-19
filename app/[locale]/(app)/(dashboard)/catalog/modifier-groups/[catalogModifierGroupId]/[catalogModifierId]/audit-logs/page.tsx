import {
  createAuditLogsPage,
  generateAuditLogsMetadata,
} from "@/components/AuditLogsPage";

export const generateMetadata = generateAuditLogsMetadata;

export default createAuditLogsPage<{
  catalogModifierGroupId: string;
  catalogModifierId: string;
}>({
  adminScope: true,
  resolveTarget: ({ catalogModifierGroupId, catalogModifierId }) => ({
    href: `/catalog/modifier-groups/${catalogModifierGroupId}/${catalogModifierId}/audit-logs`,
    resourceId: catalogModifierId,
  }),
  resource: "catalogModifier",
});
