import {
  createAuditLogsPage,
  generateAuditLogsMetadata,
} from "@/components/AuditLogsPage";

export const generateMetadata = generateAuditLogsMetadata;

export default createAuditLogsPage<{ menuItemId: string }>({
  resolveTarget: ({ menuItemId }) => ({
    href: `/menus/listings/${menuItemId}/audit-logs`,
    resourceId: menuItemId,
  }),
  resource: "menuItem",
});
