import {
  createAuditLogsPage,
  generateAuditLogsMetadata,
} from "@/components/AuditLogsPage";

export const generateMetadata = generateAuditLogsMetadata;

export default createAuditLogsPage<{
  catalogItemId: string;
  catalogSectionId: string;
}>({
  adminScope: true,
  resolveTarget: ({ catalogItemId, catalogSectionId }) => ({
    href: `/catalog/sections/${catalogSectionId}/${catalogItemId}/audit-logs`,
    resourceId: catalogItemId,
  }),
  resource: "catalogItem",
});
