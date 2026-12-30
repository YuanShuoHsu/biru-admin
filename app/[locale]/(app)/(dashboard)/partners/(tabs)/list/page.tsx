import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import Partners from ".";

import ErrorAlert from "@/components/ErrorAlert";

import type { Locale } from "@/i18n/routing";

import { settle } from "@/utils/fetcher";
import { getPartners } from "@/utils/partners";
import { getSession } from "@/utils/session";

interface PartnersPageProps {
  params: Promise<{ locale: Locale }>;
}

export const generateMetadata = async ({
  params,
}: PartnersPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tPartners = await getTranslations({ locale, namespace: "partners" });

  return { title: tPartners("label") };
};

const PartnersPage = async () => {
  const [session, cookieStore] = await Promise.all([getSession(), cookies()]);

  if (session?.user?.role !== "admin") notFound();

  const { data, error } = await settle(
    getPartners({ headers: { cookie: cookieStore.toString() } }),
  );

  if (error) return <ErrorAlert />;

  return <Partners partners={data} />;
};

export default PartnersPage;
