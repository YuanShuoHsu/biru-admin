import { Suspense } from "react";

import MenuCard from "@/app/[locale]/(app)/(dashboard)/menus/MenuCard";

import { hasRolePermission } from "@/utils/organizations";
import {
  getMemberRole,
  getResolvedAdminOrganizationMenu,
} from "@/utils/session";

interface SubheaderMenusModifierGroupsPageProps {
  searchParams: Promise<{ organization?: string }>;
}

const SubheaderMenusModifierGroupsContent = async ({
  searchParams,
}: SubheaderMenusModifierGroupsPageProps) => {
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
      canWrite={hasRolePermission(role, { menu: ["update"] })}
      menu={menu}
      organizationSlug={organization.slug}
    />
  );
};

const SubheaderMenusModifierGroupsPage = (
  props: SubheaderMenusModifierGroupsPageProps,
) => (
  <Suspense fallback={<MenuCard loading />}>
    <SubheaderMenusModifierGroupsContent {...props} />
  </Suspense>
);

export default SubheaderMenusModifierGroupsPage;
