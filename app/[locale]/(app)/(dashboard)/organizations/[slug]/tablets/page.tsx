import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import OrganizationsSlugTablets from ".";

import ErrorAlert from "@/components/ErrorAlert";

import type { Locale } from "@/i18n/routing";

import type { Tablet } from "@/types/organizations";

import { fetcher, settle } from "@/utils/fetcher";
import { hasRolePermission } from "@/utils/organizations";
import { getFullOrganization, getSession } from "@/utils/session";

interface OrganizationsSlugTabletsPageProps {
  params: Promise<{ locale: Locale; slug: string }>;
  searchParams: Promise<{ code?: string | string[] }>;
}

export const generateMetadata = async ({
  params,
}: OrganizationsSlugTabletsPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tOrganizations = await getTranslations({
    locale,
    namespace: "organizations",
  });

  return { title: tOrganizations("tablets.label") };
};

const OrganizationsSlugTabletsPage = async ({
  params,
  searchParams,
}: OrganizationsSlugTabletsPageProps) => {
  const [{ slug }, { code }] = await Promise.all([params, searchParams]);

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
    !hasRolePermission(currentUserRole, { tablet: ["read"] })
  )
    notFound();

  const { data: rows, error: rowsError } = await settle(
    fetcher<Tablet[]>(`/api/organizations/${organizationSlug}/tablets`, {
      headers: { cookie: cookieStore.toString() },
    }),
  );

  if (rowsError) return <ErrorAlert />;

  return (
    <OrganizationsSlugTablets
      closed={!!data.closedAt}
      code={[code].flat()[0]?.trim() || undefined}
      organizationName={data.name}
      organizationSlug={organizationSlug}
      rows={rows}
    />
  );
};

export default OrganizationsSlugTabletsPage;
