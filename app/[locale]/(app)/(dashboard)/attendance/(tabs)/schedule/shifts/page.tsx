// https://nextjs.org/docs/app/guides/streaming#status-codes

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import Shifts from ".";

import ErrorAlert from "@/components/ErrorAlert";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import {
  attendanceShiftFilterFieldValues,
  attendanceShiftSortFieldValues,
  filterOperatorValues,
} from "@/types/api";
import type {
  AttendanceContext,
  AttendanceShift,
  AttendanceShiftFilterField,
  AttendanceShiftSortField,
} from "@/types/attendance";
import type { FilterOperator, SortDirection } from "@/types/dataGrid";
import type { Organization } from "@/types/organizations";

import {
  type AttendanceShiftFilter,
  getAttendanceContext,
  getAttendanceShifts,
} from "@/utils/attendance";
import { getQuickFilterEnums, resolveGridSearchParams } from "@/utils/dataGrid";
import { getAttendanceDayKindEnumOptions } from "@/utils/enumOptions";
import { type FetchResult, settle } from "@/utils/fetcher";
import { hasRolePermission } from "@/utils/organizations";
import { getAttendanceAccess } from "@/utils/session";

interface ShiftsPageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{
    filterField?: string;
    filterOperator?: string;
    filterValue?: string;
    organization?: string;
    page?: string;
    pageSize?: string;
    quickFilterEnums?: string | string[];
    quickFilterValue?: string;
    sortBy?: string;
    sortDirection?: string;
    incompleteAttendance?: string;
    unreviewedOvertime?: string;
  }>;
}

export const generateMetadata = async ({
  params,
}: ShiftsPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tAttendance = await getTranslations({
    locale,
    namespace: "attendance",
  });

  return { title: tAttendance("shifts.label") };
};

interface ShiftsContentProps {
  canCancel: boolean;
  canReviewExtraWork: boolean;
  canViewAuditLog: boolean;
  filterField?: AttendanceShiftFilterField;
  filterOperator?: FilterOperator;
  filterValue?: string;
  organization: Organization;
  page: number;
  pageSize: number;
  quickFilterValue?: string;
  results: Promise<
    [
      FetchResult<{ shifts: AttendanceShift[]; total: number }>,
      FetchResult<AttendanceContext>,
    ]
  >;
  shiftFilter?: AttendanceShiftFilter;
  sortBy?: AttendanceShiftSortField;
  sortDirection?: SortDirection;
}

const ShiftsContent = async ({ results, ...props }: ShiftsContentProps) => {
  const [{ data: shifts, error }, { data: context, error: contextError }] =
    await results;
  if (error || contextError) return <ErrorAlert />;

  const { shifts: rows, total: rowCount } = shifts;
  const { employee, selfReviewAllowed } = context;

  return (
    <Shifts
      {...props}
      canReviewOwn={selfReviewAllowed.attendanceRequest}
      employeeId={employee?.id}
      key={props.organization.slug}
      rowCount={rowCount}
      rows={rows}
    />
  );
};

const ShiftsPage = async ({ params, searchParams }: ShiftsPageProps) => {
  const [cookieStore, { locale }, rawSearchParams] = await Promise.all([
    cookies(),
    params,
    searchParams,
  ]);

  const fetchOptions = { headers: { cookie: cookieStore.toString() } };

  const access = await getAttendanceAccess(rawSearchParams.organization);

  if (!access) notFound();

  const { memberRole, organization } = access;

  if (!hasRolePermission(memberRole, { shift: ["read"] })) notFound();

  const {
    filterField,
    filterOperator,
    filterValue,
    page,
    pageSize,
    quickFilterValue,
    redirectParams,
    sortBy,
    sortDirection,
  } = resolveGridSearchParams({
    searchParams: rawSearchParams,
    sortFields: attendanceShiftSortFieldValues,
    filterFields: attendanceShiftFilterFieldValues,
    filterOperators: filterOperatorValues,
    organizationSlug: organization.slug,
  });

  if (redirectParams)
    redirect({
      href: `/attendance/schedule/shifts?${redirectParams.toString()}`,
      locale,
    });

  const tAttendance = await getTranslations({
    locale,
    namespace: "attendance",
  });

  const quickFilterEnums = quickFilterValue
    ? getQuickFilterEnums(
        quickFilterValue,
        getAttendanceDayKindEnumOptions(tAttendance),
      )
    : [];

  const canReviewExtraWork = hasRolePermission(memberRole, {
    attendanceRequest: ["update"],
  });

  const shiftFilter =
    canReviewExtraWork && rawSearchParams.unreviewedOvertime === "true"
      ? "unreviewedOvertime"
      : rawSearchParams.incompleteAttendance === "true"
        ? "incompleteAttendance"
        : undefined;

  const results = Promise.all([
    settle(
      getAttendanceShifts(
        organization.slug,
        "org",
        {
          page,
          pageSize,
          filterField,
          filterOperator,
          filterValue,
          quickFilterEnums,
          quickFilterValue,
          sortBy,
          sortDirection,
        },
        fetchOptions,
        shiftFilter,
      ),
    ),
    settle(getAttendanceContext(organization.slug, fetchOptions)),
  ]);

  return (
    <Suspense fallback={<Shifts loading />}>
      <ShiftsContent
        canCancel={hasRolePermission(memberRole, { shift: ["update"] })}
        canReviewExtraWork={canReviewExtraWork}
        canViewAuditLog={hasRolePermission(memberRole, { auditLog: ["read"] })}
        filterField={filterField}
        filterOperator={filterOperator}
        filterValue={filterValue}
        organization={organization}
        page={page}
        pageSize={pageSize}
        quickFilterValue={quickFilterValue}
        results={results}
        shiftFilter={shiftFilter}
        sortBy={sortBy}
        sortDirection={sortDirection}
      />
    </Suspense>
  );
};

export default ShiftsPage;
