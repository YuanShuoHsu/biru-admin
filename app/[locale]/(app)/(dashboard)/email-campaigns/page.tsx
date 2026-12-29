import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import EmailCampaigns from ".";

import ErrorAlert from "@/components/ErrorAlert";

import type { Locale } from "@/i18n/routing";

import {
  getEmailCampaignAudience,
  getEmailCampaigns,
} from "@/utils/emailCampaigns";
import { settle } from "@/utils/fetcher";
import { getSession } from "@/utils/session";

interface EmailCampaignsPageProps {
  params: Promise<{ locale: Locale }>;
}

export const generateMetadata = async ({
  params,
}: EmailCampaignsPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tEmailCampaigns = await getTranslations({
    locale,
    namespace: "emailCampaigns",
  });

  return { title: tEmailCampaigns("label") };
};

const EmailCampaignsPage = async () => {
  const [cookieStore, session] = await Promise.all([cookies(), getSession()]);

  if (session?.user?.role !== "admin") notFound();

  const fetchOptions = { headers: { cookie: cookieStore.toString() } };

  const [campaigns, audience] = await Promise.all([
    settle(getEmailCampaigns(fetchOptions)),
    settle(getEmailCampaignAudience(fetchOptions)),
  ]);

  if (campaigns.error || audience.error) return <ErrorAlert />;

  return <EmailCampaigns audience={audience.data} campaigns={campaigns.data} />;
};

export default EmailCampaignsPage;
