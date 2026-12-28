// https://nextjs.org/docs/app/guides/streaming#status-codes

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import Requests from ".";
import {
  ALL_ROWS_QUERY,
  LATEST_OVERTIME_QUERY,
  SWAP_INVITATIONS_QUERY,
} from "./definitions";

import ErrorAlert from "@/components/ErrorAlert";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import type { Organization } from "@/types/organizations";

import {
  getAttendanceAnnualLeaveNotices,
  getAttendanceContext,
  getAttendanceLeaveBalances,
  getAttendanceLeaveCases,
  getAttendanceLeaveTypes,
  getAttendanceParentalChildren,
  getAttendanceParentalReturns,
  getAttendanceRequests,
} from "@/utils/attendance";
import { settle } from "@/utils/fetcher";
import { getAttendanceAccess } from "@/utils/session";

interface RequestsPageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ organization?: string }>;
}

export const generateMetadata = async ({
  params,
}: RequestsPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tAttendance = await getTranslations({
    locale,
    namespace: "attendance",
  });

  return { title: tAttendance("requests.label") };
};

const getMyRequests = async (organizationSlug: string, init: RequestInit) => {
  const { employee } = await getAttendanceContext(organizationSlug, init);

  if (!employee) return { isEmployee: false };

  const enabled = employee.status === "active";
  const terminated = employee.status === "terminated";

  const [
    requests,
    swapInvitations,
    overtime,
    leaveTypes,
    balances,
    leaveCases,
    parentalReturns,
    notices,
    parentalChildren,
  ] = await Promise.all([
    enabled || terminated
      ? getAttendanceRequests(organizationSlug, "me", {}, init)
      : undefined,
    enabled
      ? getAttendanceRequests(
          organizationSlug,
          "me",
          SWAP_INVITATIONS_QUERY,
          init,
        )
      : undefined,
    enabled
      ? getAttendanceRequests(
          organizationSlug,
          "me",
          LATEST_OVERTIME_QUERY,
          init,
        )
      : undefined,
    enabled
      ? getAttendanceLeaveTypes(
          organizationSlug,
          { ...ALL_ROWS_QUERY, sortDirection: "asc" },
          init,
        )
      : undefined,
    getAttendanceLeaveBalances(organizationSlug, "me", ALL_ROWS_QUERY, init),
    getAttendanceLeaveCases(organizationSlug, "me", ALL_ROWS_QUERY, init),
    getAttendanceParentalReturns(organizationSlug, "me", ALL_ROWS_QUERY, init),
    getAttendanceAnnualLeaveNotices(
      organizationSlug,
      "me",
      ALL_ROWS_QUERY,
      init,
    ),
    getAttendanceParentalChildren(organizationSlug, "me", ALL_ROWS_QUERY, init),
  ]);

  return {
    balances: balances.balances,
    enabled,
    isEmployee: true,
    leaveCases: leaveCases.leaveCases,
    leaveTypes: leaveTypes?.leaveTypes,
    notices: notices.notices,
    overtime: overtime?.requests,
    parentalChildren: parentalChildren.parentalChildren,
    parentalReturns: parentalReturns.parentalReturns,
    requests: requests && { data: requests.requests, total: requests.total },
    swapInvitations: swapInvitations?.requests,
    terminated,
  };
};

interface RequestsContentProps {
  init: RequestInit;
  organization: Organization;
}

const RequestsContent = async ({
  init,
  organization,
}: RequestsContentProps) => {
  const { data, error } = await settle(getMyRequests(organization.slug, init));
  if (error) return <ErrorAlert />;

  return (
    <Requests {...data} key={organization.slug} organization={organization} />
  );
};

const RequestsPage = async ({ params, searchParams }: RequestsPageProps) => {
  const [cookieStore, { locale }, { organization: organizationSlug }] =
    await Promise.all([cookies(), params, searchParams]);

  const access = await getAttendanceAccess(organizationSlug);

  if (!access) notFound();

  const { organization } = access;

  if (organizationSlug !== organization.slug) {
    const params = new URLSearchParams({ organization: organization.slug });

    redirect({
      href: `/attendance/mine/requests?${params.toString()}`,
      locale,
    });
  }

  return (
    <Suspense fallback={<Requests loading />}>
      <RequestsContent
        init={{ headers: { cookie: cookieStore.toString() } }}
        organization={organization}
      />
    </Suspense>
  );
};

export default RequestsPage;
