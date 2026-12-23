import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import PrepaidReports from ".";

import { resolveReportMonth } from "@/app/[locale]/(app)/(dashboard)/reports/definitions";

import ErrorAlert from "@/components/ErrorAlert";

import type { Locale } from "@/i18n/routing";

import { settle } from "@/utils/fetcher";
import { getPrepaidReport } from "@/utils/prepaid";
import { getSession } from "@/utils/session";

interface PrepaidReportsPageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ month?: string }>;
}

export const generateMetadata = async ({
  params,
}: PrepaidReportsPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tPrepaid = await getTranslations({ locale, namespace: "prepaid" });

  return { title: tPrepaid("reports.label") };
};

const PrepaidReportsPage = async ({
  params,
  searchParams,
}: PrepaidReportsPageProps) => {
  const [session, cookieStore, { locale }, { month: rawMonth }] =
    await Promise.all([getSession(), cookies(), params, searchParams]);

  if (session?.user?.role !== "admin") notFound();

  const { data, error } = await settle(
    getPrepaidReport(resolveReportMonth(rawMonth), {
      headers: { "Accept-Language": locale, cookie: cookieStore.toString() },
    }),
  );

  if (error) return <ErrorAlert />;

  return <PrepaidReports report={data} />;
};

export default PrepaidReportsPage;
