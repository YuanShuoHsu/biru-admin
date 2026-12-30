// https://nextjs.org/docs/app/guides/streaming#status-codes

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import Mine from ".";
import { getMyShiftsQuery } from "./definitions";

import ErrorAlert from "@/components/ErrorAlert";

import { MAX_PAGE_SIZE } from "@/constants/pagination";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import {
  getAttendanceContext,
  getAttendanceLeaveCases,
  getAttendanceLeaveTypes,
  getAttendancePunchableShifts,
  getAttendanceShifts,
  getClaimableShifts,
  getMyAttendanceAvailability,
} from "@/utils/attendance";
import { settle } from "@/utils/fetcher";
import { getAttendanceAccess } from "@/utils/session";

interface MinePageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ organization?: string }>;
}

export const generateMetadata = async ({
  params,
}: MinePageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tAttendance = await getTranslations({
    locale,
    namespace: "attendance",
  });

  return { title: tAttendance("mine.label") };
};

const getMine = async (organizationSlug: string, init: RequestInit) => {
  const { employee } = await getAttendanceContext(organizationSlug, init);

  const enabled = employee?.status === "active";
  const terminated = employee?.status === "terminated";

  const [
    upcoming,
    past,
    punchableShifts,
    leaveTypes,
    leaveCases,
    openShifts,
    availability,
  ] = await Promise.all([
    enabled
      ? getAttendanceShifts(
          organizationSlug,
          "me",
          getMyShiftsQuery("upcoming"),
          init,
        )
      : undefined,
    enabled || terminated
      ? getAttendanceShifts(
          organizationSlug,
          "me",
          getMyShiftsQuery(terminated ? "all" : "past"),
          init,
        )
      : undefined,
    enabled ? getAttendancePunchableShifts(organizationSlug, init) : undefined,
    enabled
      ? getAttendanceLeaveTypes(
          organizationSlug,
          { pageSize: MAX_PAGE_SIZE, sortDirection: "asc" },
          init,
        )
      : undefined,
    enabled
      ? getAttendanceLeaveCases(
          organizationSlug,
          "me",
          { pageSize: MAX_PAGE_SIZE },
          init,
        )
      : undefined,
    enabled ? getClaimableShifts(organizationSlug, init) : undefined,
    employee && !terminated
      ? getMyAttendanceAvailability(organizationSlug, init)
      : undefined,
  ]);

  return {
    availability,
    enabled,
    leaveCases: leaveCases?.leaveCases,
    leaveTypes: leaveTypes?.leaveTypes,
    openShifts,
    past: past && { data: past.shifts, total: past.total },
    punchableShifts,
    terminated,
    upcoming: upcoming && { data: upcoming.shifts, total: upcoming.total },
  };
};

interface MineContentProps {
  init: RequestInit;
  organizationSlug: string;
}

const MineContent = async ({ init, organizationSlug }: MineContentProps) => {
  const { data, error } = await settle(getMine(organizationSlug, init));
  if (error) return <ErrorAlert />;

  return (
    <Mine
      {...data}
      key={organizationSlug}
      organizationSlug={organizationSlug}
    />
  );
};

const MinePage = async ({ params, searchParams }: MinePageProps) => {
  const [cookieStore, { locale }, { organization: organizationSlug }] =
    await Promise.all([cookies(), params, searchParams]);

  const access = await getAttendanceAccess(organizationSlug);

  if (!access) notFound();

  const { organization } = access;

  if (organizationSlug !== organization.slug) {
    const params = new URLSearchParams({ organization: organization.slug });

    redirect({
      href: `/attendance/mine/shifts?${params.toString()}`,
      locale,
    });
  }

  return (
    <Suspense fallback={<Mine loading />}>
      <MineContent
        init={{ headers: { cookie: cookieStore.toString() } }}
        organizationSlug={organization.slug}
      />
    </Suspense>
  );
};

export default MinePage;
