// https://nextjs.org/docs/app/guides/streaming#status-codes

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import BoundRecipe from "@/components/BoundRecipe";

import ErrorAlert from "@/components/ErrorAlert";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import { isMissingResource, settle } from "@/utils/fetcher";
import { getHref } from "@/utils/href";
import { getRecipeByMenuItem } from "@/utils/inventory";
import { getAdminMenu, getAdminMenuItem } from "@/utils/menus";
import { hasRolePermission } from "@/utils/organizations";
import { getAdminOrganization, getMemberRole } from "@/utils/session";

interface MenuItemRecipePageProps {
  params: Promise<{
    locale: Locale;
    menuItemId: string;
  }>;
  searchParams: Promise<{ organization?: string }>;
}

export const generateMetadata = async ({
  params,
}: MenuItemRecipePageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tInventory = await getTranslations({ locale, namespace: "inventory" });

  return { title: tInventory("recipes.label") };
};

const MenuItemRecipePage = async ({
  params,
  searchParams,
}: MenuItemRecipePageProps) => {
  const [cookieStore, { locale, menuItemId }, rawSearchParams] =
    await Promise.all([cookies(), params, searchParams]);

  const fetchOptions = { headers: { cookie: cookieStore.toString() } };
  const { data: menuItem, error: menuItemError } = await settle(
    getAdminMenuItem(menuItemId, fetchOptions),
  );
  if (isMissingResource(menuItemError)) notFound();
  if (menuItemError) return <ErrorAlert />;

  const { data: menu, error: menuError } = await settle(
    getAdminMenu(menuItem.menuId, fetchOptions),
  );
  if (isMissingResource(menuError)) notFound();
  if (menuError) return <ErrorAlert />;

  const selectedOrganization = await getAdminOrganization(
    menu.organizationId,
    rawSearchParams.organization,
  );
  if (!selectedOrganization) notFound();

  if (rawSearchParams.organization !== selectedOrganization.slug)
    redirect({
      href: getHref(`/menus/listings/${menuItemId}/ingredients`, {
        organization: selectedOrganization.slug,
      }),
      locale,
    });

  const [memberRole, { data: recipe, error: recipeError }] = await Promise.all([
    getMemberRole(selectedOrganization.id),
    settle(getRecipeByMenuItem(menuItemId, fetchOptions)),
  ]);
  if (recipeError) return <ErrorAlert />;

  if (menuItem.recipe && !recipe) notFound();

  const canCreate =
    !selectedOrganization.closedAt &&
    hasRolePermission(memberRole, {
      inventory: ["create"],
    });
  const canViewAuditLog = hasRolePermission(memberRole, {
    auditLog: ["read"],
  });
  const canViewPurchasing = hasRolePermission(memberRole, {
    purchasing: ["read"],
  });
  const canWrite =
    !selectedOrganization.closedAt &&
    hasRolePermission(memberRole, {
      inventory: ["update"],
    });

  return (
    <BoundRecipe
      canCreate={canCreate}
      canViewAuditLog={canViewAuditLog}
      canViewPurchasing={canViewPurchasing}
      canWrite={canWrite}
      menuItem={menuItem}
      organization={selectedOrganization}
      recipe={recipe}
    />
  );
};

export default MenuItemRecipePage;
