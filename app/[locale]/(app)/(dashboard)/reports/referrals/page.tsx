import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import ReferralReport from "./ReferralReport";
import ReferralSetting from "./ReferralSetting";

import ErrorAlert from "@/components/ErrorAlert";

import type { Locale } from "@/i18n/routing";

import type { ReferralSetting as ReferralSettingType } from "@/types/reports";

import { fetcher, settle } from "@/utils/fetcher";
import { hasRolePermission } from "@/utils/organizations";
import {
  getMemberRole,
  getResolvedAdminOrganization,
  getSession,
} from "@/utils/session";

interface ReferralsPageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ organization?: string }>;
}

export const generateMetadata = async ({
  params,
}: ReferralsPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tReports = await getTranslations({ locale, namespace: "reports" });

  return { title: tReports("referrals.label") };
};

const ReferralsPage = async ({ searchParams }: ReferralsPageProps) => {
  const [cookieStore, { organization: slug }] = await Promise.all([
    cookies(),
    searchParams,
  ]);
  const [organization, session] = await Promise.all([
    getResolvedAdminOrganization(slug),
    getSession(),
  ]);
  if (!organization) notFound();

  if (session?.user?.role !== "admin") {
    if (
      !hasRolePermission(await getMemberRole(organization.id), {
        customerReport: ["read"],
      })
    )
      notFound();

    return <ReferralReport organizationSlug={organization.slug} />;
  }

  const { data: setting, error } = await settle(
    fetcher<ReferralSettingType>("/api/referral-settings", {
      headers: { cookie: cookieStore.toString() },
    }),
  );

  return (
    <>
      {error ? <ErrorAlert /> : <ReferralSetting setting={setting} />}
      <ReferralReport />
    </>
  );
};

export default ReferralsPage;
