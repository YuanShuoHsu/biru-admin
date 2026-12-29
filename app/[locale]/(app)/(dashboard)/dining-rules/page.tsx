import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import DiningRules from ".";

import ErrorAlert from "@/components/ErrorAlert";

import type { Locale } from "@/i18n/routing";

import type { DiningRules as DiningRulesData } from "@/types/menus";

import { fetcher, settle } from "@/utils/fetcher";
import { getSession } from "@/utils/session";

interface DiningRulesPageProps {
  params: Promise<{ locale: Locale }>;
}

export const generateMetadata = async ({
  params,
}: DiningRulesPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tMenus = await getTranslations({ locale, namespace: "menus" });

  return { title: tMenus("diningRules.label") };
};

const DiningRulesPage = async () => {
  const [session, cookieStore] = await Promise.all([getSession(), cookies()]);

  if (session?.user?.role !== "admin") notFound();

  const { data, error } = await settle(
    fetcher<DiningRulesData>("/api/dining-rules", {
      headers: { cookie: cookieStore.toString() },
    }),
  );
  if (error) return <ErrorAlert />;

  return <DiningRules diningRules={data} />;
};

export default DiningRulesPage;
