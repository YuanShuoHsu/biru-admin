import {
  createAuditLogsPage,
  generateAuditLogsMetadata,
} from "@/components/AuditLogsPage";

export const generateMetadata = generateAuditLogsMetadata;

export default createAuditLogsPage<{ modifierId: string }>({
  resolveTarget: ({ modifierId }) => ({
    ancestorId: modifierId,
    href: `/menus/modifiers/${modifierId}/audit-logs`,
  }),
  resource: "modifier",
});
