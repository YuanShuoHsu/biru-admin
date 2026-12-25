import {
  createAuditLogsPage,
  generateAuditLogsMetadata,
} from "@/components/AuditLogsPage";

export const generateMetadata = generateAuditLogsMetadata;

export default createAuditLogsPage<{
  modifierId: string;
  recipeId: string;
}>({
  resolveTarget: ({ modifierId, recipeId }) => ({
    href: `/menus/modifiers/${modifierId}/ingredients/${recipeId}/audit-logs`,
    resourceId: recipeId,
  }),
  resource: "recipe",
});
