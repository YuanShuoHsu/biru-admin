import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import OrganizationsSlugDiningTables from ".";

import ErrorAlert from "@/components/ErrorAlert";

import type { Locale } from "@/i18n/routing";

import type { DiningTablesResponse } from "@/types/organizations";

import { fetcher, settle } from "@/utils/fetcher";
import { hasRolePermission } from "@/utils/organizations";
import { getFullOrganization, getSession } from "@/utils/session";

interface OrganizationsSlugDiningTablesPageProps {
  params: Promise<{ locale: Locale; slug: string }>;
}

export const generateMetadata = async ({
  params,
}: OrganizationsSlugDiningTablesPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tOrganizations = await getTranslations({
    locale,
    namespace: "organizations",
  });

  return { title: tOrganizations("diningTables.label") };
};

const OrganizationsSlugDiningTablesPage = async ({
  params,
}: OrganizationsSlugDiningTablesPageProps) => {
  const { slug } = await params;

  const organizationSlug = decodeURIComponent(slug);

  const [{ data, error }, session, cookieStore] = await Promise.all([
    settle(getFullOrganization(organizationSlug)),
    getSession(),
    cookies(),
  ]);

  if (error?.status === 400 || error?.status === 403) notFound();
  if (error) return <ErrorAlert />;
  if (!data) notFound();

  const currentUserRole = data.members.find(
    ({ userId }) => userId === session?.user?.id,
  )?.role;
  const isPlatformAdmin = session?.user?.role === "admin";

  if (
    !isPlatformAdmin &&
    !hasRolePermission(currentUserRole, { diningTable: ["read"] })
  )
    notFound();

  const { data: diningTables, error: diningTablesError } = await settle(
    fetcher<DiningTablesResponse>(
      `/api/organizations/${organizationSlug}/dining-tables`,
      {
        headers: { cookie: cookieStore.toString() },
      },
    ),
  );

  if (diningTablesError) return <ErrorAlert />;

  return (
    <OrganizationsSlugDiningTables
      closed={!!data.closedAt}
      diningTables={diningTables}
      organizationSlug={organizationSlug}
    />
  );
};

export default OrganizationsSlugDiningTablesPage;
