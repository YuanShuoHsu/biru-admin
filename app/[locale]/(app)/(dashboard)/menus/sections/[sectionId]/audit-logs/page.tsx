import {
  createAuditLogsPage,
  generateAuditLogsMetadata,
} from "@/components/AuditLogsPage";

export const generateMetadata = generateAuditLogsMetadata;

export default createAuditLogsPage<{ sectionId: string }>({
  resolveTarget: ({ sectionId }) => ({
    ancestorId: sectionId,
    href: `/menus/sections/${sectionId}/audit-logs`,
  }),
  resource: "menuSection",
});
