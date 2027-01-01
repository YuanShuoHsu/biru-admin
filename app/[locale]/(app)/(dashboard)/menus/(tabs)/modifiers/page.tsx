// https://nextjs.org/docs/app/guides/streaming#status-codes

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import MenusModifiers from ".";

import ErrorAlert from "@/components/ErrorAlert";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import type { StoreCatalogModifier } from "@/types/catalog";

import { type FetchResult, settle } from "@/utils/fetcher";
import { getHref } from "@/utils/href";
import { getAdminStoreCatalogModifiers } from "@/utils/menus";
import { getOrganization, hasRolePermission } from "@/utils/organizations";
import {
  getMemberRole,
  getResolvedAdminOrganization,
  getSession,
} from "@/utils/session";

interface MenusModifiersPageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ organization?: string }>;
}

export const generateMetadata = async ({
  params,
}: MenusModifiersPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tMenus = await getTranslations({ locale, namespace: "menus" });

  return { title: tMenus("modifiers.label") };
};

interface MenusModifiersContentProps {
  canEditPrice: boolean;
  canUpdateAvailability: boolean;
  canViewAuditLog: boolean;
  canViewRecipe: boolean;
  canWrite: boolean;
  driveThruEnabled: boolean;
  organizationSlug: string;
  modifiers: Promise<FetchResult<StoreCatalogModifier[]>>;
}

const MenusModifiersContent = async ({
  modifiers: modifiersResult,
  ...props
}: MenusModifiersContentProps) => {
  const { data: modifiers, error } = await modifiersResult;
  if (error) return <ErrorAlert />;

  return (
    <MenusModifiers {...props} key={props.organizationSlug} rows={modifiers} />
  );
};

const MenusModifiersPage = async ({
  params,
  searchParams,
}: MenusModifiersPageProps) => {
  const [cookieStore, { locale }, rawSearchParams] = await Promise.all([
    cookies(),
    params,
    searchParams,
  ]);

  const { data: organization, error: organizationError } = await settle(
    getResolvedAdminOrganization(rawSearchParams.organization),
  );
  if (organizationError) return <ErrorAlert />;
  if (!organization) notFound();

  if (rawSearchParams.organization !== organization.slug)
    redirect({
      href: getHref("/menus/modifiers", { organization: organization.slug }),
      locale,
    });

  const modifiers = settle(
    getAdminStoreCatalogModifiers(organization.slug, {
      headers: { cookie: cookieStore.toString() },
    }),
  );
  const [role, session, { data: organizationDetail }] = await Promise.all([
    getMemberRole(organization.id),
    getSession(),
    settle(getOrganization(organization.slug)),
  ]);

  const canUpdateAvailability =
    !organization.closedAt &&
    hasRolePermission(role, {
      itemAvailability: ["update"],
    });
  const canViewAuditLog = hasRolePermission(role, { auditLog: ["read"] });
  const canViewRecipe = hasRolePermission(role, { inventory: ["read"] });
  const canWrite =
    !organization.closedAt && hasRolePermission(role, { menu: ["update"] });
  // 門市沒開自訂售價時後端拒絕改加價（403 priceSetByBrand），平台管理員除外
  const canEditPrice =
    canWrite &&
    (session?.user?.role === "admin" ||
      !!organizationDetail?.allowLocalPricing);

  return (
    <Suspense fallback={<MenusModifiers loading />}>
      <MenusModifiersContent
        canEditPrice={canEditPrice}
        canUpdateAvailability={canUpdateAvailability}
        canViewAuditLog={canViewAuditLog}
        canViewRecipe={canViewRecipe}
        canWrite={canWrite}
        driveThruEnabled={organizationDetail?.driveThruEnabled ?? true}
        organizationSlug={organization.slug}
        modifiers={modifiers}
      />
    </Suspense>
  );
};

export default MenusModifiersPage;
