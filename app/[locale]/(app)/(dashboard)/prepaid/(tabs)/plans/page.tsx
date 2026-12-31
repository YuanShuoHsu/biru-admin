import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import PrepaidPlans from ".";

import ErrorAlert from "@/components/ErrorAlert";

import type { Locale } from "@/i18n/routing";

import { settle } from "@/utils/fetcher";
import { getOrganizations } from "@/utils/organizations";
import { getPrepaidPlans, getPrepaidSetting } from "@/utils/prepaid";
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

  const init = { headers: { cookie: cookieStore.toString() } };
  const [
    { data: organizations, error: organizationsError },
    { data: plans, error },
    { data: setting, error: settingError },
  ] = await Promise.all([
    settle(getOrganizations(init)),
    settle(getPrepaidPlans(init)),
    settle(getPrepaidSetting(init)),
  ]);

  if (error || organizationsError || settingError) return <ErrorAlert />;

  return (
    <PrepaidPlans
      organizations={organizations.filter(
        ({ closedAt, id }) => !closedAt || id === setting.invoiceOrganizationId,
      )}
      plans={plans}
      setting={setting}
    />
  );
};

export default PrepaidPlansPage;
