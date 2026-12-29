import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import HandbookEditor from ".";

import ErrorAlert from "@/components/ErrorAlert";

import type { Locale } from "@/i18n/routing";

import type { HandbookDraft, HandbookVersion } from "@/types/bulletin";

import { HANDBOOK_DRAFT_URL, HANDBOOK_VERSIONS_URL } from "@/utils/bulletin";
import { fetcher, settle } from "@/utils/fetcher";
import { getSession } from "@/utils/session";

interface HandbookEditorPageProps {
  params: Promise<{ locale: Locale }>;
}

export const generateMetadata = async ({
  params,
}: HandbookEditorPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tBulletin = await getTranslations({ locale, namespace: "bulletin" });

  return { title: tBulletin("editor.label") };
};

const HandbookEditorPage = async () => {
  const [session, cookieStore] = await Promise.all([getSession(), cookies()]);

  if (session?.user?.role !== "admin") notFound();

  const fetchOptions = { headers: { cookie: cookieStore.toString() } };

  const [draft, versions] = await Promise.all([
    settle(fetcher<HandbookDraft>(HANDBOOK_DRAFT_URL, fetchOptions)),
    settle(fetcher<HandbookVersion[]>(HANDBOOK_VERSIONS_URL, fetchOptions)),
  ]);
  if (draft.error || versions.error) return <ErrorAlert />;

  return <HandbookEditor draft={draft.data} versions={versions.data} />;
};

export default HandbookEditorPage;
