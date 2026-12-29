import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import Handbook from ".";

import ErrorAlert from "@/components/ErrorAlert";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import type { Handbook as HandbookData } from "@/types/bulletin";

import { getHandbookUrl } from "@/utils/bulletin";
import { fetcher, settle } from "@/utils/fetcher";
import { hasRolePermission } from "@/utils/organizations";
import { getMemberRole, getResolvedAdminOrganization } from "@/utils/session";

interface HandbookPageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ organization?: string }>;
}

export const generateMetadata = async ({
  params,
}: HandbookPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tBulletin = await getTranslations({ locale, namespace: "bulletin" });

  return { title: tBulletin("handbook.label") };
};

const HandbookPage = async ({ params, searchParams }: HandbookPageProps) => {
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
      href: `/bulletin/handbook?${new URLSearchParams({ organization: slug })}`,
      locale,
    });

  const fetchOptions = { headers: { cookie: cookieStore.toString() } };

  const [{ data, error }, memberRole] = await Promise.all([
    settle(fetcher<HandbookData | null>(getHandbookUrl(slug), fetchOptions)),
    getMemberRole(selectedOrganization.id),
  ]);
  if (error) return <ErrorAlert />;

  return (
    <Handbook
      canViewReaders={hasRolePermission(memberRole, { announcement: ["read"] })}
      handbook={data}
      key={slug}
      organizationSlug={slug}
    />
  );
};

export default HandbookPage;
