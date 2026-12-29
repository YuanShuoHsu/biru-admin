import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import Announcements from ".";

import ErrorAlert from "@/components/ErrorAlert";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import type { MyAnnouncement } from "@/types/bulletin";

import { getMyAnnouncementsUrl } from "@/utils/bulletin";
import { fetcher, settle } from "@/utils/fetcher";
import { getResolvedAdminOrganization } from "@/utils/session";

interface AnnouncementsPageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ organization?: string }>;
}

export const generateMetadata = async ({
  params,
}: AnnouncementsPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tBulletin = await getTranslations({ locale, namespace: "bulletin" });

  return { title: tBulletin("announcements.label") };
};

const AnnouncementsPage = async ({
  params,
  searchParams,
}: AnnouncementsPageProps) => {
  const [cookieStore, { locale }, { organization }] = await Promise.all([
    cookies(),
    params,
    searchParams,
  ]);

  const selectedOrganization = await getResolvedAdminOrganization(organization);
  if (!selectedOrganization) notFound();

  const { slug } = selectedOrganization;

  if (organization !== slug)
    redirect({
      href: `/bulletin/announcements?${new URLSearchParams({ organization: slug })}`,
      locale,
    });

  const fetchOptions = { headers: { cookie: cookieStore.toString() } };

  const { data, error } = await settle(
    fetcher<MyAnnouncement[]>(getMyAnnouncementsUrl(slug), fetchOptions),
  );
  if (error) return <ErrorAlert />;

  return (
    <Announcements announcements={data} key={slug} organizationSlug={slug} />
  );
};

export default AnnouncementsPage;
