// https://nextjs.org/docs/app/guides/streaming#status-codes

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import EmployeeLeaves from "../../../EmployeeLeaves";

import ErrorAlert from "@/components/ErrorAlert";

import { ATTENDANCE_EMPLOYEE_LEAVES_PATH } from "@/constants/attendance";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import {
  attendanceEmployeeLeaveFilterFieldValues,
  attendanceEmployeeLeaveSortFieldValues,
  filterOperatorValues,
} from "@/types/api";
import type {
  AttendanceEmployeeLeave,
  AttendanceEmployeeLeaveFilterField,
  AttendanceEmployeeLeaveSortField,
} from "@/types/attendance";
import type { FilterOperator, SortDirection } from "@/types/dataGrid";
import type { Organization } from "@/types/organizations";

import { getAttendanceEmployeeLeaves } from "@/utils/attendance";
import { resolveGridSearchParams } from "@/utils/dataGrid";
import { type FetchResult, settle } from "@/utils/fetcher";
import { hasRolePermission } from "@/utils/organizations";
import { getAttendanceAccess } from "@/utils/session";

interface EmployeeLeavesPageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{
    filterField?: string;
    filterOperator?: string;
    filterValue?: string;
    organization?: string;
    page?: string;
    pageSize?: string;
    quickFilterValue?: string;
    sortBy?: string;
    sortDirection?: string;
  }>;
}

export const generateMetadata = async ({
  params,
}: EmployeeLeavesPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tAttendance = await getTranslations({
    locale,
    namespace: "attendance",
  });

  return { title: tAttendance("employeeLeaves.label") };
};

interface EmployeeLeavesContentProps {
  detailPaths: string[];
  employeeLeaves: Promise<
    FetchResult<{ employeeLeaves: AttendanceEmployeeLeave[]; total: number }>
  >;
  filterField?: AttendanceEmployeeLeaveFilterField;
  filterOperator?: FilterOperator;
  filterValue?: string;
  organization: Organization;
  page: number;
  pageSize: number;
  quickFilterValue?: string;
  sortBy?: AttendanceEmployeeLeaveSortField;
  sortDirection?: SortDirection;
}

const EmployeeLeavesContent = async ({
  employeeLeaves,
  ...props
}: EmployeeLeavesContentProps) => {
  const { data, error } = await employeeLeaves;
  if (error) return <ErrorAlert />;

  return (
    <EmployeeLeaves
      {...props}
      key={props.organization.slug}
      rowCount={data.total}
      rows={data.employeeLeaves}
    />
  );
};

const EmployeeLeavesPage = async ({
  params,
  searchParams,
}: EmployeeLeavesPageProps) => {
  const [cookieStore, { locale }, rawSearchParams] = await Promise.all([
    cookies(),
    params,
    searchParams,
  ]);

  const access = await getAttendanceAccess(rawSearchParams.organization);

  if (!access) notFound();

  const { memberRole, organization } = access;

  if (
    !hasRolePermission(memberRole, {
      leaveBalance: ["read"],
      leaveCase: ["read"],
    })
  )
    notFound();

  const { redirectParams, ...query } = resolveGridSearchParams({
    searchParams: rawSearchParams,
    sortFields: attendanceEmployeeLeaveSortFieldValues,
    filterFields: attendanceEmployeeLeaveFilterFieldValues,
    filterOperators: filterOperatorValues,
    organizationSlug: organization.slug,
  });

  if (redirectParams)
    redirect({
      href: `${ATTENDANCE_EMPLOYEE_LEAVES_PATH}?${redirectParams.toString()}`,
      locale,
    });

  const employeeLeaves = settle(
    getAttendanceEmployeeLeaves(organization.slug, query, {
      headers: { cookie: cookieStore.toString() },
    }),
  );

  return (
    <Suspense fallback={<EmployeeLeaves loading />}>
      <EmployeeLeavesContent
        {...query}
        detailPaths={[
          "/attendance/leave/balances",
          "/attendance/leave/cases",
          ...(hasRolePermission(memberRole, { payslip: ["read"] })
            ? ["/attendance/leave/annual-leave-notices"]
            : []),
        ]}
        employeeLeaves={employeeLeaves}
        organization={organization}
      />
    </Suspense>
  );
};

export default EmployeeLeavesPage;
