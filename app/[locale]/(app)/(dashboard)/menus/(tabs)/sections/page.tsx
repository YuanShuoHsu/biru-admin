// https://nextjs.org/docs/app/guides/streaming#status-codes

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import MenusSections from ".";

import ErrorAlert from "@/components/ErrorAlert";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import type { StoreCatalogSection } from "@/types/catalog";

import { type FetchResult, settle } from "@/utils/fetcher";
import { getHref } from "@/utils/href";
import { getAdminStoreCatalogSections } from "@/utils/menus";
import { hasRolePermission } from "@/utils/organizations";
import { getMemberRole, getResolvedAdminOrganization } from "@/utils/session";

interface MenusSectionsPageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ organization?: string }>;
}

export const generateMetadata = async ({
  params,
}: MenusSectionsPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tMenus = await getTranslations({ locale, namespace: "menus" });

  return { title: tMenus("sections.label") };
};

interface MenusSectionsContentProps {
  canViewAuditLog: boolean;
  canWrite: boolean;
  organizationSlug: string;
  sections: Promise<FetchResult<StoreCatalogSection[]>>;
}

const MenusSectionsContent = async ({
  sections: sectionsResult,
  ...props
}: MenusSectionsContentProps) => {
  const { data: sections, error } = await sectionsResult;
  if (error) return <ErrorAlert />;

  return (
    <MenusSections {...props} key={props.organizationSlug} rows={sections} />
  );
};

const MenusSectionsPage = async ({
  params,
  searchParams,
}: MenusSectionsPageProps) => {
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
      href: getHref("/menus/sections", { organization: organization.slug }),
      locale,
    });

  const sections = settle(
    getAdminStoreCatalogSections(organization.slug, {
      headers: { cookie: cookieStore.toString() },
    }),
  );
  const role = await getMemberRole(organization.id);

  const canViewAuditLog = hasRolePermission(role, { auditLog: ["read"] });
  const canWrite =
    !organization.closedAt && hasRolePermission(role, { menu: ["update"] });

  return (
    <Suspense fallback={<MenusSections loading />}>
      <MenusSectionsContent
        canViewAuditLog={canViewAuditLog}
        canWrite={canWrite}
        organizationSlug={organization.slug}
        sections={sections}
      />
    </Suspense>
  );
};

export default MenusSectionsPage;
