import {
  createAuditLogsPage,
  generateAuditLogsMetadata,
} from "@/components/AuditLogsPage";

export const generateMetadata = generateAuditLogsMetadata;

export default createAuditLogsPage<{ reservationId: string }>({
  resolveTarget: ({ reservationId }) => ({
    href: `/reservations/${reservationId}/audit-logs`,
    resourceId: reservationId,
  }),
  resource: "reservation",
});
