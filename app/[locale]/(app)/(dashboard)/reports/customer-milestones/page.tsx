import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import CustomerMilestones from ".";

import ErrorAlert from "@/components/ErrorAlert";

import type { Locale } from "@/i18n/routing";

import type { CustomerMilestoneRecord } from "@/types/reports";

import { fetcher, settle } from "@/utils/fetcher";
import { hasRolePermission } from "@/utils/organizations";
import {
  getMemberRole,
  getResolvedAdminOrganization,
  getSession,
} from "@/utils/session";

interface CustomerMilestonesPageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ organization?: string }>;
}

export const generateMetadata = async ({
  params,
}: CustomerMilestonesPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tReports = await getTranslations({ locale, namespace: "reports" });

  return { title: tReports("customerMilestones.label") };
};

const CustomerMilestonesPage = async ({
  searchParams,
}: CustomerMilestonesPageProps) => {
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
      customerReport: ["read"],
    })
  )
    notFound();

  const url = isAdmin
    ? "/api/customer-milestones"
    : `/api/organizations/${organization.slug}/customer-milestones`;
  const { data, error } = await settle(
    fetcher<CustomerMilestoneRecord[]>(url, {
      headers: { cookie: cookieStore.toString() },
    }),
  );
  if (error) return <ErrorAlert />;

  return <CustomerMilestones key={url} rows={data} url={url} />;
};

export default CustomerMilestonesPage;
