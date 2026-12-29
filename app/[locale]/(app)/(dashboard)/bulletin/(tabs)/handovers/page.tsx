import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import Handovers from ".";

import ErrorAlert from "@/components/ErrorAlert";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import type { HandoverNoteListResponse } from "@/types/bulletin";

import { getHandoverNotesPageUrl } from "@/utils/bulletin";
import { fetcher, settle } from "@/utils/fetcher";
import { getResolvedAdminOrganization } from "@/utils/session";

interface HandoversPageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ organization?: string }>;
}

export const generateMetadata = async ({
  params,
}: HandoversPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tBulletin = await getTranslations({ locale, namespace: "bulletin" });

  return { title: tBulletin("handovers.label") };
};

const HandoversPage = async ({ params, searchParams }: HandoversPageProps) => {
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
      href: `/bulletin/handovers?${new URLSearchParams({ organization: slug })}`,
      locale,
    });

  const fetchOptions = { headers: { cookie: cookieStore.toString() } };

  const [open, resolved] = await Promise.all(
    [false, true].map((resolved) =>
      settle(
        fetcher<HandoverNoteListResponse>(
          getHandoverNotesPageUrl(slug, resolved),
          fetchOptions,
        ),
      ),
    ),
  );
  if (open.error || resolved.error) return <ErrorAlert />;

  return (
    <Handovers
      key={slug}
      openNotes={open.data}
      organizationSlug={slug}
      resolvedNotes={resolved.data}
    />
  );
};

export default HandoversPage;
