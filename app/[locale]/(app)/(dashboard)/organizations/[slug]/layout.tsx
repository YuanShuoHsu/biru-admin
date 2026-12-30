import { cookies } from "next/headers";

import OrganizationsSlugTabs from "./OrganizationsSlugTabs";

import { CountStoreProvider } from "@/providers/count-store-provider";

import type { DeliveryPlatformStore } from "@/types/organizations";

import { isActiveSession } from "@/utils/auth";
import { fetcher, settle } from "@/utils/fetcher";
import { hasRolePermission } from "@/utils/organizations";
import { getFullOrganization, getSession } from "@/utils/session";

interface OrganizationsSlugLayoutProps {
  children: React.ReactNode;
  params: Promise<{ locale: string; slug: string }>;
}

const getPendingInvitationCount = async (
  params: OrganizationsSlugLayoutProps["params"],
) => {
  const { slug } = await params;

  const { data } = await settle(getFullOrganization(decodeURIComponent(slug)));

  return (
    data?.invitations.filter(
      (invitation) =>
        invitation.status === "pending" && isActiveSession(invitation),
    ).length ?? 0
  );
};

// biru-api 沒設任何外送平台的金鑰時回空陣列，分頁就不顯示
const hasDeliveryPlatforms = async (organizationId: string) => {
  const cookieStore = await cookies();

  const { data } = await settle(
    fetcher<DeliveryPlatformStore[]>(
      `/api/organizations/${organizationId}/delivery-platforms`,
      { headers: { cookie: cookieStore.toString() } },
    ),
  );

  return !!data?.length;
};

const getTabAccess = async (params: OrganizationsSlugLayoutProps["params"]) => {
  const { slug } = await params;

  const [{ data }, session] = await Promise.all([
    settle(getFullOrganization(decodeURIComponent(slug))),
    getSession(),
  ]);

  const currentUserRole = data?.members.find(
    ({ userId }) => userId === session?.user?.id,
  )?.role;
  const isPlatformAdmin = session?.user?.role === "admin";

  return {
    canManageDeliveryPlatforms:
      isPlatformAdmin && !!data && (await hasDeliveryPlatforms(data.id)),
    canManageDiningTables:
      isPlatformAdmin ||
      hasRolePermission(currentUserRole, { diningTable: ["read"] }),
    canManageEcpayMerchants: isPlatformAdmin,
    canReadTaxRegistration:
      isPlatformAdmin ||
      hasRolePermission(currentUserRole, { taxRegistration: ["read"] }),
    canManageTablets:
      isPlatformAdmin ||
      hasRolePermission(currentUserRole, { tablet: ["read"] }),
    canUpdateOrganization:
      isPlatformAdmin ||
      hasRolePermission(currentUserRole, { organization: ["update"] }),
  };
};

const OrganizationsSlugLayout = ({
  children,
  params,
}: OrganizationsSlugLayoutProps) => (
  <CountStoreProvider>
    <OrganizationsSlugTabs
      pendingInvitationCount={getPendingInvitationCount(params)}
      tabAccess={getTabAccess(params)}
    >
      {children}
    </OrganizationsSlugTabs>
  </CountStoreProvider>
);

export default OrganizationsSlugLayout;
