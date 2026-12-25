import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import OrganizationsSlugSpecialHours from ".";

import ErrorAlert from "@/components/ErrorAlert";

import type { Locale } from "@/i18n/routing";

import type { SpecialHours } from "@/types/organizations";

import { fetcher, settle } from "@/utils/fetcher";
import { hasRolePermission } from "@/utils/organizations";
import { getFullOrganization, getSession } from "@/utils/session";

interface OrganizationsSlugSpecialHoursPageProps {
  params: Promise<{ locale: Locale; slug: string }>;
}

export const generateMetadata = async ({
  params,
}: OrganizationsSlugSpecialHoursPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tOrganizations = await getTranslations({
    locale,
    namespace: "organizations",
  });

  return { title: tOrganizations("specialHours.label") };
};

const OrganizationsSlugSpecialHoursPage = async ({
  params,
}: OrganizationsSlugSpecialHoursPageProps) => {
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
    !hasRolePermission(currentUserRole, { organization: ["update"] })
  )
    notFound();

  const { data: rows, error: rowsError } = await settle(
    fetcher<SpecialHours[]>(
      `/api/organizations/${organizationSlug}/special-hours`,
      { headers: { cookie: cookieStore.toString() } },
    ),
  );

  if (rowsError) return <ErrorAlert />;

  return (
    <OrganizationsSlugSpecialHours
      closed={!!data.closedAt}
      organizationSlug={organizationSlug}
      rows={rows}
    />
  );
};

export default OrganizationsSlugSpecialHoursPage;
