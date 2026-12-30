import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import EmployeeProfile from ".";
import { getEmployeeProfile } from "./definitions";

import ErrorAlert from "@/components/ErrorAlert";

import type { Locale } from "@/i18n/routing";

import {
  getAttendanceContext,
  getAttendanceLegalStatusObligations,
} from "@/utils/attendance";
import { isMissingResource, settle } from "@/utils/fetcher";
import { hasRolePermission } from "@/utils/organizations";
import { getAttendanceAccess } from "@/utils/session";

interface EmployeePageProps {
  params: Promise<{ employeeId: string; locale: Locale }>;
  searchParams: Promise<{ organization?: string }>;
}

export const generateMetadata = async ({
  params,
}: EmployeePageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tAttendance = await getTranslations({
    locale,
    namespace: "attendance",
  });

  return { title: tAttendance("employee") };
};

const EmployeePage = async ({ params, searchParams }: EmployeePageProps) => {
  const [cookieStore, { employeeId }, { organization: organizationSlug }] =
    await Promise.all([cookies(), params, searchParams]);

  const access = await getAttendanceAccess(organizationSlug);

  if (!access) notFound();

  const { memberRole, organization } = access;

  if (!hasRolePermission(memberRole, { employee: ["read"] })) notFound();

  const init = { headers: { cookie: cookieStore.toString() } };

  const scope = {
    canManageChildren: hasRolePermission(memberRole, {
      parentalChild: ["create", "read"],
    }),
    canManageTerms: hasRolePermission(memberRole, {
      payrollTerm: ["create", "read", "update"],
    }),
    canReadLeave: hasRolePermission(memberRole, {
      leaveBalance: ["read"],
      leaveCase: ["read"],
    }),
  };

  const { data, error } = await settle(
    Promise.all([
      getEmployeeProfile(organization.slug, employeeId, scope, init),
      getAttendanceLegalStatusObligations(organization.slug, init),
      getAttendanceContext(organization.slug, init),
    ]),
  );
  if (isMissingResource(error)) notFound();
  if (error) return <ErrorAlert />;

  const [profile, legalStatusObligations, context] = data;

  return (
    <EmployeeProfile
      canDelete={hasRolePermission(memberRole, { employee: ["delete"] })}
      canDeleteChildren={hasRolePermission(memberRole, {
        parentalChild: ["delete"],
      })}
      canUpdateChildren={hasRolePermission(memberRole, {
        parentalChild: ["update"],
      })}
      canViewAuditLog={hasRolePermission(memberRole, { auditLog: ["read"] })}
      canWrite={hasRolePermission(memberRole, {
        employee: ["create", "update"],
      })}
      isOwnReviewBlocked={
        !context.selfReviewAllowed.parentalChild &&
        context.employee?.id === employeeId
      }
      legalStatusObligations={legalStatusObligations}
      organization={organization}
      profile={profile}
      scope={scope}
    />
  );
};

export default EmployeePage;
