// https://nextjs.org/docs/app/guides/streaming#status-codes

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import StaffingForecast from ".";
import WeekToolbar from "./WeekToolbar";

import ErrorAlert from "@/components/ErrorAlert";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import { Alert } from "@mui/material";

import type { AttendanceStaffingForecast } from "@/types/attendance";

import {
  attendanceCalendarDate,
  attendanceCalendarRange,
  getAttendanceStaffingForecast,
} from "@/utils/attendance";
import { type FetchResult, settle } from "@/utils/fetcher";
import { hasRolePermission } from "@/utils/organizations";
import { getAttendanceAccess } from "@/utils/session";

interface StaffingForecastPageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ date?: string; organization?: string }>;
}

export const generateMetadata = async ({
  params,
}: StaffingForecastPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tAttendance = await getTranslations({
    locale,
    namespace: "attendance",
  });

  return { title: tAttendance("staffing.label") };
};

interface StaffingForecastContentProps {
  forecast: Promise<FetchResult<AttendanceStaffingForecast>>;
}

const StaffingForecastContent = async ({
  forecast,
}: StaffingForecastContentProps) => {
  const { data, error } = await forecast;
  if (error) return <ErrorAlert />;

  return <StaffingForecast days={data.days} />;
};

const StaffingForecastPage = async ({
  params,
  searchParams,
}: StaffingForecastPageProps) => {
  const [
    cookieStore,
    { locale },
    { date: dateParam, organization: organizationSlug },
  ] = await Promise.all([cookies(), params, searchParams]);

  const access = await getAttendanceAccess(organizationSlug);

  if (!access) notFound();

  const { memberRole, organization } = access;

  const date = attendanceCalendarDate(dateParam);

  if (organizationSlug !== organization.slug || dateParam !== date) {
    const params = new URLSearchParams({
      date,
      organization: organization.slug,
    });

    redirect({
      href: `/attendance/schedule/staffing?${params.toString()}`,
      locale,
    });
  }

  if (!hasRolePermission(memberRole, { shift: ["read"] })) notFound();

  const tAttendance = await getTranslations({
    locale,
    namespace: "attendance",
  });

  const week = attendanceCalendarRange("week", date).from.format("YYYY-MM-DD");

  const forecast = settle(
    getAttendanceStaffingForecast(organization.slug, week, {
      headers: { cookie: cookieStore.toString() },
    }),
  );

  return (
    <>
      <Alert severity="info">{tAttendance("staffing.hint")}</Alert>
      <WeekToolbar date={date} />
      <Suspense
        fallback={<StaffingForecast loading />}
        key={`${organization.slug}-${week}`}
      >
        <StaffingForecastContent forecast={forecast} />
      </Suspense>
    </>
  );
};

export default StaffingForecastPage;
