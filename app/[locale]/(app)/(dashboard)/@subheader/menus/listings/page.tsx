import { Suspense } from "react";

import MenuCard from "@/app/[locale]/(app)/(dashboard)/menus/MenuCard";

import { hasRolePermission } from "@/utils/organizations";
import {
  getMemberRole,
  getResolvedAdminOrganizationMenu,
} from "@/utils/session";

interface SubheaderMenusListingsPageProps {
  searchParams: Promise<{ organization?: string }>;
}

const SubheaderMenusListingsContent = async ({
  searchParams,
}: SubheaderMenusListingsPageProps) => {
  const { organization: organizationSlug } = await searchParams;

  const { organization, menu } =
    await getResolvedAdminOrganizationMenu(organizationSlug);
  if (!organization || !menu) return null;

  const role = await getMemberRole(menu.organizationId);

  return (
    <MenuCard
      canViewAuditLog={hasRolePermission(role, {
        auditLog: ["read"],
      })}
      canWrite={
        !organization.closedAt && hasRolePermission(role, { menu: ["update"] })
      }
      menu={menu}
      organizationName={organization.name}
      organizationSlug={organization.slug}
    />
  );
};

const SubheaderMenusListingsPage = (props: SubheaderMenusListingsPageProps) => (
  <Suspense fallback={<MenuCard loading />}>
    <SubheaderMenusListingsContent {...props} />
  </Suspense>
);

export default SubheaderMenusListingsPage;
