import { Suspense } from "react";

import MenuCard from "@/app/[locale]/(app)/(dashboard)/menus/MenuCard";

import { hasRolePermission } from "@/utils/organizations";
import {
  getMemberRole,
  getResolvedAdminOrganizationMenu,
} from "@/utils/session";

interface SubheaderMenusModifiersPageProps {
  searchParams: Promise<{ organization?: string }>;
}

const SubheaderMenusModifiersContent = async ({
  searchParams,
}: SubheaderMenusModifiersPageProps) => {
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

const SubheaderMenusModifiersPage = (
  props: SubheaderMenusModifiersPageProps,
) => (
  <Suspense fallback={<MenuCard loading />}>
    <SubheaderMenusModifiersContent {...props} />
  </Suspense>
);

export default SubheaderMenusModifiersPage;
