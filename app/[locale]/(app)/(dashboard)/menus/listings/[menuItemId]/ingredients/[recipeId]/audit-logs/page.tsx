import {
  createAuditLogsPage,
  generateAuditLogsMetadata,
} from "@/components/AuditLogsPage";

export const generateMetadata = generateAuditLogsMetadata;

export default createAuditLogsPage<{
  menuItemId: string;
  recipeId: string;
}>({
  resolveTarget: ({ menuItemId, recipeId }) => ({
    href: `/menus/listings/${menuItemId}/ingredients/${recipeId}/audit-logs`,
    resourceId: recipeId,
  }),
  resource: "recipe",
});
