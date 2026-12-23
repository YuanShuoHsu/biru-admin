import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import PrepaidPlans from ".";

import ErrorAlert from "@/components/ErrorAlert";

import type { Locale } from "@/i18n/routing";

import { settle } from "@/utils/fetcher";
import { getPrepaidPlans } from "@/utils/prepaid";
import { getSession } from "@/utils/session";

interface PrepaidPlansPageProps {
  params: Promise<{ locale: Locale }>;
}

export const generateMetadata = async ({
  params,
}: PrepaidPlansPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tPrepaid = await getTranslations({ locale, namespace: "prepaid" });

  return { title: tPrepaid("plans.label") };
};

const PrepaidPlansPage = async () => {
  const [session, cookieStore] = await Promise.all([getSession(), cookies()]);

  if (session?.user?.role !== "admin") notFound();

  const { data, error } = await settle(
    getPrepaidPlans({ headers: { cookie: cookieStore.toString() } }),
  );

  if (error) return <ErrorAlert />;

  return <PrepaidPlans plans={data} />;
};

export default PrepaidPlansPage;
