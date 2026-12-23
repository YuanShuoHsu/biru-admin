import {
  createAuditLogsPage,
  generateAuditLogsMetadata,
} from "@/components/AuditLogsPage";

export const generateMetadata = generateAuditLogsMetadata;

export default createAuditLogsPage<{ couponId: string }>({
  adminScope: true,
  includeDescendants: true,
  resolveTarget: ({ couponId }) => ({
    href: `/coupons/${couponId}/audit-logs`,
    resourceId: couponId,
  }),
  resource: "coupon",
});
