// https://nextjs.org/docs/app/guides/streaming#status-codes

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import Payroll from ".";
import { getMonthlyPayroll } from "./definitions";

import {
  getDefaultReportMonth,
  isReportMonth,
} from "../../../../reports/definitions";

import ErrorAlert from "@/components/ErrorAlert";

import { MAX_PAGE_SIZE } from "@/constants/pagination";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import type { Organization } from "@/types/organizations";

import {
  getAttendanceEmployees,
  getAttendanceSettings,
  getMissingPayrollSettings,
  getPayrollEarningTypes,
  getPayrollTerms,
} from "@/utils/attendance";
import { settle } from "@/utils/fetcher";
import { hasRolePermission } from "@/utils/organizations";
import { getAttendanceAccess } from "@/utils/session";

interface PayrollPageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ month?: string; organization?: string }>;
}

export const generateMetadata = async ({
  params,
}: PayrollPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tAttendance = await getTranslations({
    locale,
    namespace: "attendance",
  });

  return { title: tAttendance("payslips.storeLabel") };
};

interface PayrollContentProps {
  canCreate: boolean;
  canManage: boolean;
  canManageTerms: boolean;
  canReadSettings: boolean;
  init: RequestInit;
  month: string;
  organization: Organization;
}

const PayrollContent = async ({
  canReadSettings,
  init,
  month,
  organization,
  ...props
}: PayrollContentProps) => {
  const { data, error } = await settle(
    Promise.all([
      getMonthlyPayroll(organization.slug, month, init),
      getAttendanceEmployees(
        organization.slug,
        { pageSize: MAX_PAGE_SIZE },
        init,
      ),
      getPayrollTerms(organization.slug, init),
      getPayrollEarningTypes(
        organization.slug,
        { pageSize: MAX_PAGE_SIZE, sortDirection: "asc" },
        init,
      ),
      canReadSettings
        ? getAttendanceSettings(organization.slug, init).then(
            getMissingPayrollSettings,
          )
        : [],
    ]),
  );
  if (error) return <ErrorAlert />;

  const [payroll, { employees }, terms, { earningTypes }, missingSettings] =
    data;

  return (
    <Payroll
      {...props}
      earningTypes={earningTypes}
      employees={employees}
      key={organization.slug}
      missingSettings={missingSettings}
      month={month}
      organization={organization}
      payroll={payroll}
      terms={terms}
    />
  );
};

const PayrollPage = async ({ params, searchParams }: PayrollPageProps) => {
  const [
    cookieStore,
    { locale },
    { month: rawMonth, organization: organizationSlug },
  ] = await Promise.all([cookies(), params, searchParams]);

  const access = await getAttendanceAccess(organizationSlug);

  if (!access) notFound();

  const { memberRole, organization } = access;

  if (
    !hasRolePermission(memberRole, { payrollTerm: ["read"], payslip: ["read"] })
  )
    notFound();

  if (organizationSlug !== organization.slug) {
    const params = new URLSearchParams({ organization: organization.slug });

    redirect({
      href: `/attendance/payroll/statements?${params.toString()}`,
      locale,
    });
  }

  return (
    <Suspense fallback={<Payroll loading />}>
      <PayrollContent
        canCreate={hasRolePermission(memberRole, { payslip: ["create"] })}
        canManage={hasRolePermission(memberRole, { payslip: ["update"] })}
        canManageTerms={hasRolePermission(memberRole, {
          payrollTerm: ["create", "update"],
        })}
        canReadSettings={hasRolePermission(memberRole, {
          attendanceSetting: ["read"],
        })}
        init={{ headers: { cookie: cookieStore.toString() } }}
        month={
          isReportMonth(rawMonth)
            ? rawMonth
            : getDefaultReportMonth("personnel")
        }
        organization={organization}
      />
    </Suspense>
  );
};

export default PayrollPage;
