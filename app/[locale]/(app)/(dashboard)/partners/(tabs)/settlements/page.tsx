import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import PartnerSettlements from ".";

import ErrorAlert from "@/components/ErrorAlert";

import type { Locale } from "@/i18n/routing";

import { settle } from "@/utils/fetcher";
import { getPartnerSettlements } from "@/utils/partners";
import { getSession } from "@/utils/session";

import { storeToday } from "@/app/[locale]/(app)/(dashboard)/reports/definitions";

interface PartnerSettlementsPageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ year?: string }>;
}

export const generateMetadata = async ({
  params,
}: PartnerSettlementsPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tPartners = await getTranslations({ locale, namespace: "partners" });

  return { title: tPartners("settlements.label") };
};

const PartnerSettlementsPage = async ({
  searchParams,
}: PartnerSettlementsPageProps) => {
  const [session, cookieStore, { year: requestedYear }] = await Promise.all([
    getSession(),
    cookies(),
    searchParams,
  ]);

  if (session?.user?.role !== "admin") notFound();

  // 一月時要付的是去年 12 月的結算
  const year = /^20\d{2}$/.test(requestedYear ?? "")
    ? String(requestedYear)
    : storeToday().subtract(1, "month").format("YYYY");

  const { data, error } = await settle(
    getPartnerSettlements(year, {
      headers: { cookie: cookieStore.toString() },
    }),
  );

  if (error) return <ErrorAlert />;

  return <PartnerSettlements key={year} settlements={data} year={year} />;
};

export default PartnerSettlementsPage;
