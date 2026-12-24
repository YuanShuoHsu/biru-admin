import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import MyOpenShifts from ".";

import ErrorAlert from "@/components/ErrorAlert";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import { getAttendanceContext, getClaimableShifts } from "@/utils/attendance";
import { settle } from "@/utils/fetcher";
import { getAttendanceAccess } from "@/utils/session";

interface MyOpenShiftsPageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ organization?: string }>;
}

export const generateMetadata = async ({
  params,
}: MyOpenShiftsPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tAttendance = await getTranslations({
    locale,
    namespace: "attendance",
  });

  return { title: tAttendance("openShifts.label") };
};

const MyOpenShiftsPage = async ({
  params,
  searchParams,
}: MyOpenShiftsPageProps) => {
  const [cookieStore, { locale }, { organization: organizationSlug }] =
    await Promise.all([cookies(), params, searchParams]);

  const access = await getAttendanceAccess(organizationSlug);

  if (!access) notFound();

  const { organization } = access;

  if (organizationSlug !== organization.slug) {
    const params = new URLSearchParams({ organization: organization.slug });

    redirect({
      href: `/attendance/mine/open-shifts?${params.toString()}`,
      locale,
    });
  }

  const init = { headers: { cookie: cookieStore.toString() } };

  const { data: context, error: contextError } = await settle(
    getAttendanceContext(organization.slug, init),
  );
  if (contextError) return <ErrorAlert />;

  const enabled =
    !!context.employee && context.employee.status !== "terminated";

  const { data: openShifts, error } = await settle(
    enabled
      ? getClaimableShifts(organization.slug, init)
      : Promise.resolve(undefined),
  );
  if (error) return <ErrorAlert />;

  return (
    <MyOpenShifts
      openShifts={openShifts}
      key={organization.slug}
      organization={organization}
    />
  );
};

export default MyOpenShiftsPage;
