// https://nextjs.org/docs/app/guides/streaming#status-codes

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import Pending from ".";
import { getPendingItems, type PendingScope } from "./definitions";

import ErrorAlert from "@/components/ErrorAlert";

import { MAX_PAGE_SIZE } from "@/constants/pagination";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import type { Organization } from "@/types/organizations";

import {
  getAttendanceEmployees,
  getAttendanceLeaveTypes,
  getAttendanceLegalStatusObligations,
} from "@/utils/attendance";
import { settle } from "@/utils/fetcher";
import { hasRolePermission } from "@/utils/organizations";
import { getAttendanceAccess } from "@/utils/session";

interface PendingPageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ organization?: string }>;
}

export const generateMetadata = async ({
  params,
}: PendingPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tAttendance = await getTranslations({
    locale,
    namespace: "attendance",
  });

  return { title: tAttendance("groups.pending") };
};

interface PendingContentProps {
  canGrantLeaveCase: boolean;
  init: RequestInit;
  organization: Organization;
  recordPages: string[];
  scope: PendingScope;
}

const PendingContent = async ({
  init,
  organization,
  scope,
  ...props
}: PendingContentProps) => {
  const { data, error } = await settle(
    Promise.all([
      getPendingItems(organization.slug, scope, init),
      getAttendanceLeaveTypes(
        organization.slug,
        { pageSize: MAX_PAGE_SIZE, sortDirection: "asc" },
        init,
      ),
      getAttendanceEmployees(
        organization.slug,
        { pageSize: MAX_PAGE_SIZE },
        init,
      ),
      getAttendanceLegalStatusObligations(organization.slug, init),
    ]),
  );
  if (error) return <ErrorAlert />;

  const [items, { leaveTypes }, { employees }, legalStatusObligations] = data;

  return (
    <Pending
      {...props}
      employees={employees}
      items={items}
      key={organization.slug}
      leaveTypes={leaveTypes}
      legalStatusObligations={legalStatusObligations}
      organization={organization}
      scope={scope}
    />
  );
};

const PendingPage = async ({ params, searchParams }: PendingPageProps) => {
  const [cookieStore, { locale }, { organization: organizationSlug }] =
    await Promise.all([cookies(), params, searchParams]);

  const access = await getAttendanceAccess(organizationSlug);

  if (!access) notFound();

  const { memberRole, organization } = access;

  if (!hasRolePermission(memberRole, { attendanceRequest: ["read"] }))
    notFound();

  if (organizationSlug !== organization.slug) {
    const params = new URLSearchParams({ organization: organization.slug });

    redirect({
      href: `/attendance/pending?${params.toString()}`,
      locale,
    });
  }

  return (
    <Suspense fallback={<Pending loading />}>
      <PendingContent
        canGrantLeaveCase={hasRolePermission(memberRole, {
          leaveCase: ["create"],
        })}
        init={{ headers: { cookie: cookieStore.toString() } }}
        organization={organization}
        recordPages={[
          "requests",
          ...(hasRolePermission(memberRole, { shift: ["read"] })
            ? ["holiday-substitutes"]
            : []),
          ...(hasRolePermission(memberRole, { parentalReturn: ["read"] })
            ? ["parental-returns"]
            : []),
        ]}
        scope={{
          canReviewParentalReturns: hasRolePermission(memberRole, {
            parentalReturn: ["read", "update"],
          }),
          canReviewRequests: hasRolePermission(memberRole, {
            attendanceRequest: ["read", "update"],
          }),
          canUpdateEmployees: hasRolePermission(memberRole, {
            employee: ["read", "update"],
          }),
          canUpdateShifts: hasRolePermission(memberRole, {
            shift: ["read", "update"],
          }),
        }}
      />
    </Suspense>
  );
};

export default PendingPage;
