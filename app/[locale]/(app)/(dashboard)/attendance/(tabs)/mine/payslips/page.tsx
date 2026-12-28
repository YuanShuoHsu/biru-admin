// https://nextjs.org/docs/app/guides/streaming#status-codes

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import Payslips from ".";

import ErrorAlert from "@/components/ErrorAlert";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import type { Organization } from "@/types/organizations";

import {
  getMyWithholdingCertificates,
  getPayrollStatements,
} from "@/utils/attendance";
import { settle } from "@/utils/fetcher";
import { getAttendanceAccess } from "@/utils/session";

interface PayslipsPageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ organization?: string }>;
}

export const generateMetadata = async ({
  params,
}: PayslipsPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tAttendance = await getTranslations({
    locale,
    namespace: "attendance",
  });

  return { title: tAttendance("payslips.label") };
};

interface PayslipsContentProps {
  init: RequestInit;
  organization: Organization;
}

const PayslipsContent = async ({
  init,
  organization,
}: PayslipsContentProps) => {
  const { data, error } = await settle(
    Promise.all([
      getPayrollStatements(organization.slug, "me", {}, init),
      getMyWithholdingCertificates(organization.slug, init),
    ]),
  );
  if (error) return <ErrorAlert />;

  const [{ statements, total }, certificates] = data;

  return (
    <Payslips
      certificates={certificates}
      key={organization.slug}
      organization={organization}
      statements={{ data: statements, total }}
    />
  );
};

const PayslipsPage = async ({ params, searchParams }: PayslipsPageProps) => {
  const [cookieStore, { locale }, { organization: organizationSlug }] =
    await Promise.all([cookies(), params, searchParams]);

  const access = await getAttendanceAccess(organizationSlug);

  if (!access) notFound();

  const { organization } = access;

  if (organizationSlug !== organization.slug) {
    const params = new URLSearchParams({ organization: organization.slug });

    redirect({
      href: `/attendance/mine/payslips?${params.toString()}`,
      locale,
    });
  }

  return (
    <Suspense fallback={<Payslips loading />}>
      <PayslipsContent
        init={{ headers: { cookie: cookieStore.toString() } }}
        organization={organization}
      />
    </Suspense>
  );
};

export default PayslipsPage;
