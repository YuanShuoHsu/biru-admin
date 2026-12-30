import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import PartnerCodes from ".";

import ErrorAlert from "@/components/ErrorAlert";

import type { Locale } from "@/i18n/routing";

import { isMissingResource, settle } from "@/utils/fetcher";
import { getOrganizations } from "@/utils/organizations";
import { getPartner } from "@/utils/partners";
import { getSession } from "@/utils/session";

interface PartnerCodesPageProps {
  params: Promise<{ locale: Locale; partnerId: string }>;
}

export const generateMetadata = async ({
  params,
}: PartnerCodesPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tPartners = await getTranslations({ locale, namespace: "partners" });

  return { title: tPartners("codes.label") };
};

const PartnerCodesPage = async ({ params }: PartnerCodesPageProps) => {
  const [session, cookieStore, { partnerId }] = await Promise.all([
    getSession(),
    cookies(),
    params,
  ]);

  if (session?.user?.role !== "admin") notFound();

  const fetchOptions = { headers: { cookie: cookieStore.toString() } };
  const [
    { data: partner, error },
    { data: organizations, error: organizationsError },
  ] = await Promise.all([
    settle(getPartner(partnerId, fetchOptions)),
    settle(getOrganizations(fetchOptions)),
  ]);

  if (isMissingResource(error)) notFound();
  if (error || organizationsError) return <ErrorAlert />;

  return <PartnerCodes organizations={organizations} partner={partner} />;
};

export default PartnerCodesPage;
