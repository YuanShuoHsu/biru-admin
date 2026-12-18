import {
  createAuditLogsPage,
  generateAuditLogsMetadata,
} from "@/components/AuditLogsPage";

export const generateMetadata = generateAuditLogsMetadata;

export default createAuditLogsPage<{ catalogSectionId: string }>({
  adminScope: true,
  resolveTarget: ({ catalogSectionId }) => ({
    href: `/catalog/sections/${catalogSectionId}/audit-logs`,
    resourceId: catalogSectionId,
  }),
  resource: "catalogSection",
});
