import EcpayAttentionButton from "@/components/EcpayAttentionButton";

import { hasRolePermission } from "@/utils/organizations";
import {
  getMemberRole,
  getResolvedAdminOrganization,
  getSession,
} from "@/utils/session";

interface EcpayAttentionToolbarProps {
  searchParams: Promise<{ organization?: string }>;
}

const EcpayAttentionToolbar = async ({
  searchParams,
}: EcpayAttentionToolbarProps) => {
  const { organization = "" } = await searchParams;

  const selectedOrganization = organization
    ? await getResolvedAdminOrganization(organization)
    : null;
  if (!selectedOrganization) return null;

  const [memberRole, session] = await Promise.all([
    getMemberRole(selectedOrganization.id),
    getSession(),
  ]);

  return (
    <EcpayAttentionButton
      canConfirmRefund={
        session?.user?.role === "admin" ||
        hasRolePermission(memberRole, { paymentRefund: ["confirm"] })
      }
      organizationSlug={selectedOrganization.slug}
    />
  );
};

export default EcpayAttentionToolbar;
