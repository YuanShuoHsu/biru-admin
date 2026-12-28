// https://nextjs.org/docs/app/guides/streaming#status-codes

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import EmployeeAvailability from ".";

import ErrorAlert from "@/components/ErrorAlert";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import type { AttendanceEmployeeAvailability } from "@/types/attendance";
import type { Organization } from "@/types/organizations";

import { getAttendanceEmployeeAvailability } from "@/utils/attendance";
import { type FetchResult, settle } from "@/utils/fetcher";
import { hasRolePermission } from "@/utils/organizations";
import { getAttendanceAccess } from "@/utils/session";

interface EmployeeAvailabilityPageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ organization?: string }>;
}

export const generateMetadata = async ({
  params,
}: EmployeeAvailabilityPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tAttendance = await getTranslations({
    locale,
    namespace: "attendance",
  });

  return { title: tAttendance("availability.storeLabel") };
};

interface EmployeeAvailabilityContentProps {
  availability: Promise<FetchResult<AttendanceEmployeeAvailability[]>>;
  organization: Organization;
}

const EmployeeAvailabilityContent = async ({
  availability,
  organization,
}: EmployeeAvailabilityContentProps) => {
  const { data: rows, error } = await availability;
  if (error) return <ErrorAlert />;

  return (
    <EmployeeAvailability
      key={organization.slug}
      organization={organization}
      rows={rows}
    />
  );
};

const EmployeeAvailabilityPage = async ({
  params,
  searchParams,
}: EmployeeAvailabilityPageProps) => {
  const [cookieStore, { locale }, { organization: organizationSlug }] =
    await Promise.all([cookies(), params, searchParams]);

  const access = await getAttendanceAccess(organizationSlug);

  if (!access) notFound();

  const { memberRole, organization } = access;

  if (organizationSlug !== organization.slug) {
    const params = new URLSearchParams({ organization: organization.slug });

    redirect({
      href: `/attendance/schedule/availability?${params.toString()}`,
      locale,
    });
  }

  if (!hasRolePermission(memberRole, { shift: ["read"] })) notFound();

  const availability = settle(
    getAttendanceEmployeeAvailability(organization.slug, {
      headers: { cookie: cookieStore.toString() },
    }),
  );

  return (
    <Suspense fallback={<EmployeeAvailability loading />}>
      <EmployeeAvailabilityContent
        availability={availability}
        organization={organization}
      />
    </Suspense>
  );
};

export default EmployeeAvailabilityPage;
