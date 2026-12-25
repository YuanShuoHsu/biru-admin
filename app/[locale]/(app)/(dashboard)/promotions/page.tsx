import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import Promotions from ".";

import ErrorAlert from "@/components/ErrorAlert";

import type { Locale } from "@/i18n/routing";

import { settle } from "@/utils/fetcher";
import { getOrganizations } from "@/utils/organizations";
import { getPromotions } from "@/utils/promotions";
import { getResolvedAdminOrganization, getSession } from "@/utils/session";

interface PromotionsPageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ organization?: string }>;
}

export const generateMetadata = async ({
  params,
}: PromotionsPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tPromotions = await getTranslations({
    locale,
    namespace: "promotions",
  });

  return { title: tPromotions("label") };
};

const PromotionsPage = async ({ searchParams }: PromotionsPageProps) => {
  const [cookieStore, { organization }] = await Promise.all([
    cookies(),
    searchParams,
  ]);
  const [session, memberOrganization] = await Promise.all([
    getSession(),
    getResolvedAdminOrganization(organization),
  ]);
  const isAdmin = session?.user?.role === "admin";

  if (!isAdmin && !memberOrganization) notFound();

  const selectedOrganization = isAdmin ? undefined : memberOrganization;
  const fetchOptions = { headers: { cookie: cookieStore.toString() } };

  const [promotions, organizations] = await Promise.all([
    settle(getPromotions(selectedOrganization?.slug, fetchOptions)),
    settle(isAdmin ? getOrganizations(fetchOptions) : Promise.resolve([])),
  ]);

  if (promotions.error || organizations.error) return <ErrorAlert />;

  return (
    <Promotions
      key={selectedOrganization?.slug}
      organization={selectedOrganization}
      organizations={organizations.data}
      promotions={promotions.data}
    />
  );
};

export default PromotionsPage;
