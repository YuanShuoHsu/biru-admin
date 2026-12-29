import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import PartnerCommissionPlans from ".";

import ErrorAlert from "@/components/ErrorAlert";

import type { Locale } from "@/i18n/routing";

import { settle } from "@/utils/fetcher";
import { getPartnerCommissionPlans } from "@/utils/partners";
import { getSession } from "@/utils/session";

interface PartnerCommissionPlansPageProps {
  params: Promise<{ locale: Locale }>;
}

export const generateMetadata = async ({
  params,
}: PartnerCommissionPlansPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tPartners = await getTranslations({ locale, namespace: "partners" });

  return { title: tPartners("plans.label") };
};

const PartnerCommissionPlansPage = async () => {
  const [session, cookieStore] = await Promise.all([getSession(), cookies()]);

  if (session?.user?.role !== "admin") notFound();

  const { data, error } = await settle(
    getPartnerCommissionPlans({ headers: { cookie: cookieStore.toString() } }),
  );

  if (error) return <ErrorAlert />;

  return <PartnerCommissionPlans plans={data} />;
};

export default PartnerCommissionPlansPage;
