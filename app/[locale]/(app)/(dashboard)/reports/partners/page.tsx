import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import PartnerReport from "./PartnerReport";

import type { Locale } from "@/i18n/routing";

import { hasRolePermission } from "@/utils/organizations";
import {
  getMemberRole,
  getResolvedAdminOrganization,
  getSession,
} from "@/utils/session";

interface PartnerReportPageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ organization?: string }>;
}

export const generateMetadata = async ({
  params,
}: PartnerReportPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tReports = await getTranslations({ locale, namespace: "reports" });

  return { title: tReports("partners.label") };
};

const PartnerReportPage = async ({ searchParams }: PartnerReportPageProps) => {
  const session = await getSession();

  if (session?.user?.role === "admin") return <PartnerReport />;

  const { organization: slug } = await searchParams;
  const organization = await getResolvedAdminOrganization(slug);
  if (
    !organization ||
    !hasRolePermission(await getMemberRole(organization.id), {
      customerReport: ["read"],
    })
  )
    notFound();

  return <PartnerReport organizationSlug={organization.slug} />;
};

export default PartnerReportPage;
