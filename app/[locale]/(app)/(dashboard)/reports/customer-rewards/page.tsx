import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import CustomerRewards from ".";

import ErrorAlert from "@/components/ErrorAlert";

import type { Locale } from "@/i18n/routing";

import type { CustomerRewardSetting } from "@/types/reports";

import { fetcher, settle } from "@/utils/fetcher";
import { hasRolePermission } from "@/utils/organizations";
import {
  getMemberRole,
  getResolvedAdminOrganization,
  getSession,
} from "@/utils/session";

interface CustomerRewardsPageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ organization?: string }>;
}

export const generateMetadata = async ({
  params,
}: CustomerRewardsPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tReports = await getTranslations({ locale, namespace: "reports" });

  return { title: tReports("customerRewards.label") };
};

const CustomerRewardsPage = async ({
  searchParams,
}: CustomerRewardsPageProps) => {
  const [cookieStore, { organization: slug }] = await Promise.all([
    cookies(),
    searchParams,
  ]);
  const [organization, session] = await Promise.all([
    getResolvedAdminOrganization(slug),
    getSession(),
  ]);
  if (!organization) notFound();

  const isAdmin = session?.user?.role === "admin";
  if (
    !isAdmin &&
    !hasRolePermission(await getMemberRole(organization.id), {
      customerReward: ["update"],
    })
  )
    notFound();

  const results = await Promise.all(
    [...(isAdmin ? [undefined] : []), organization.slug].map(
      async (organizationSlug) => ({
        organizationSlug,
        ...(await settle(
          fetcher<CustomerRewardSetting>(
            organizationSlug
              ? `/api/organizations/${organizationSlug}/customer-rewards`
              : "/api/customer-rewards",
            { headers: { cookie: cookieStore.toString() } },
          ),
        )),
      }),
    ),
  );

  return results.map(({ data, error, organizationSlug }) =>
    error ? (
      <ErrorAlert key={organizationSlug ?? "brand"} />
    ) : (
      <CustomerRewards
        canWrite={!organizationSlug || !organization.closedAt}
        key={data.id}
        organizationSlug={organizationSlug}
        setting={data}
      />
    ),
  );
};

export default CustomerRewardsPage;
