import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import AnnouncementManagement from ".";

import ErrorAlert from "@/components/ErrorAlert";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import type { AnnouncementListResponse } from "@/types/bulletin";

import { getAnnouncementsPageUrl } from "@/utils/bulletin";
import { resolveGridSearchParams } from "@/utils/dataGrid";
import { fetcher, settle } from "@/utils/fetcher";
import { hasRolePermission } from "@/utils/organizations";
import {
  getFullOrganization,
  getMemberRole,
  getResolvedAdminOrganization,
  getSession,
} from "@/utils/session";

interface AnnouncementManagementPageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{
    organization?: string;
    page?: string;
    pageSize?: string;
  }>;
}

export const generateMetadata = async ({
  params,
}: AnnouncementManagementPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tBulletin = await getTranslations({ locale, namespace: "bulletin" });

  return { title: tBulletin("manage.label") };
};

const AnnouncementManagementPage = async ({
  params,
  searchParams,
}: AnnouncementManagementPageProps) => {
  const [cookieStore, { locale }, rawSearchParams] = await Promise.all([
    cookies(),
    params,
    searchParams,
  ]);

  const selectedOrganization = await getResolvedAdminOrganization(
    rawSearchParams.organization,
  );
  if (!selectedOrganization) notFound();

  const { slug } = selectedOrganization;

  const memberRole = await getMemberRole(selectedOrganization.id);
  if (!hasRolePermission(memberRole, { announcement: ["read"] })) notFound();

  const { page, pageSize, redirectParams } = resolveGridSearchParams({
    searchParams: rawSearchParams,
    sortFields: [],
    filterFields: [],
    filterOperators: [],
    organizationSlug: slug,
  });

  if (redirectParams)
    redirect({ href: `/bulletin/manage?${redirectParams.toString()}`, locale });

  const [announcements, fullOrganization, session] = await Promise.all([
    settle(
      fetcher<AnnouncementListResponse>(
        getAnnouncementsPageUrl(slug, { page: page - 1, pageSize }),
        { headers: { cookie: cookieStore.toString() } },
      ),
    ),
    settle(getFullOrganization(slug)),
    getSession(),
  ]);
  if (announcements.error || fullOrganization.error) return <ErrorAlert />;

  return (
    <AnnouncementManagement
      closed={!!selectedOrganization.closedAt}
      isPlatformAdmin={session?.user?.role === "admin"}
      key={slug}
      organizationSlug={slug}
      page={page}
      pageSize={pageSize}
      rowCount={announcements.data.total}
      rows={announcements.data.data}
      teams={(fullOrganization.data?.teams ?? []).map(({ id, name }) => ({
        id,
        name,
      }))}
    />
  );
};

export default AnnouncementManagementPage;
