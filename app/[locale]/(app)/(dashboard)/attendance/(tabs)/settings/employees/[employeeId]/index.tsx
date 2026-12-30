"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useFormatter, useTranslations } from "next-intl";
import useSWR, { mutate as mutateCache } from "swr";

import BalancesCard from "../../../../BalancesCard";
import SectionCard from "../../../../SectionCard";
import {
  type EmployeeProfile as EmployeeProfileData,
  type EmployeeScope,
  getEmployeeProfile,
} from "./definitions";

import { EMPLOYEE_STATUS_COLORS } from "@/constants/attendance";
import { DEFAULT_PAGINATION_QUERY } from "@/constants/pagination";
import { STORE_TIMEZONE } from "@/constants/timezone";

import { attendanceReviewCountsKey } from "@/hooks/useAttendanceReviewCounts";
import { useEmployeeDialogs } from "@/hooks/useEmployeeDialogs";
import { useFormatMoney } from "@/hooks/useFormatMoney";
import { useMonthFormat } from "@/hooks/useMonthFormat";
import { usePayrollDialogs } from "@/hooks/usePayrollDialogs";

import { usePathname, useRouter } from "@/i18n/navigation";

import { Delete, History } from "@mui/icons-material";
import { Button, Chip, Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import type {
  AttendanceLegalStatusObligation,
  FoodHygieneStatus,
} from "@/types/attendance";
import type { Organization } from "@/types/organizations";

import { fromCents, weekdayDate } from "@/utils/attendance";
import { getHref } from "@/utils/href";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

const PAY_FIELDS = [
  "allowance",
  "attendanceBonus",
  "mealAllowance",
  "otherDeduction",
] as const;

const EMPLOYEES_PATH = "/attendance/settings/employees";

const HeaderStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

interface EmployeeProfileProps {
  canDelete: boolean;
  canDeleteChildren: boolean;
  canUpdateChildren: boolean;
  canViewAuditLog: boolean;
  canWrite: boolean;
  isOwnReviewBlocked: boolean;
  legalStatusObligations: AttendanceLegalStatusObligation[];
  organization: Organization;
  profile: EmployeeProfileData;
  scope: EmployeeScope;
}

const EmployeeProfile = ({
  canDelete,
  canDeleteChildren,
  canUpdateChildren,
  canViewAuditLog,
  canWrite,
  isOwnReviewBlocked,
  legalStatusObligations,
  organization,
  profile: initialProfile,
  scope,
}: EmployeeProfileProps) => {
  const currency = organization.currency ?? "";
  const organizationSlug = organization.slug;

  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const monthFormat = useMonthFormat();

  const pathname = usePathname();
  const router = useRouter();

  const tAttendance = useTranslations("attendance");
  const tAudit = useTranslations("audit");

  const { data: profile = initialProfile, mutate: mutateProfile } = useSWR(
    ["employee-profile", organizationSlug, initialProfile.employee.id, scope],
    ([, slug, id, employeeScope]: [string, string, string, EmployeeScope]) =>
      getEmployeeProfile(slug, id, employeeScope),
    { fallbackData: initialProfile },
  );

  const { balances, employee, leaveCases, member, parentalChildren, terms } =
    profile;

  const mutate = () => {
    void mutateProfile();
    void mutateCache(attendanceReviewCountsKey(organizationSlug));
  };

  const {
    handleChildrenDialog,
    handleDeleteEmployee,
    handleEmployeeDialog,
    handleHealthChecksDialog,
    handleHygieneTrainingsDialog,
    handleTaxIdentityDialog,
  } = useEmployeeDialogs({
    canDeleteChildren,
    canUpdateChildren,
    legalStatusObligations,
    mutate,
    onDeleted: () =>
      router.replace(
        getHref(EMPLOYEES_PATH, {
          ...DEFAULT_PAGINATION_QUERY,
          organization: organizationSlug,
        }),
      ),
    organizationSlug,
  });

  const { handleTermsDialog } = usePayrollDialogs({
    canManageTerms: scope.canManageTerms,
    currency,
    employees: [employee],
    mutate,
    organizationSlug,
    terms,
  });

  const date = (value?: string | null) =>
    value ? format.dateTime(new Date(value), "date") : "";

  const storeDate = (value: string) =>
    format.dateTime(dayjs.tz(value, STORE_TIMEZONE).toDate(), "date");

  const weekday = (value?: number | null) =>
    value == null
      ? tAttendance("restWeekdays.rotating")
      : format.dateTime(weekdayDate(value), "weekdayLong");

  const statusValue = (status: FoodHygieneStatus | null, label: string) =>
    status && status !== "valid" ? (
      <Chip
        color={status === "invalid" ? "error" : "warning"}
        label={label}
        size="small"
        variant="outlined"
      />
    ) : (
      label
    );

  // 後端由新到舊排，第一筆已生效的就是現在的設定
  const currentTerms = terms.find(
    ({ effectiveFrom, employeeId }) =>
      employeeId === employee.id && !dayjs(effectiveFrom).isAfter(dayjs()),
  );
  const pay = currentTerms?.terms;
  const money = (cents?: string) =>
    cents && cents !== "0" ? formatMoney(fromCents(cents), currency) : "";

  return (
    <>
      <HeaderStack direction="row">
        <Typography component="h1" variant="h5">
          {employee.name}
        </Typography>
        <Chip
          color={EMPLOYEE_STATUS_COLORS[employee.status]}
          label={tAttendance(`employeeStatus.options.${employee.status}`)}
          size="small"
          variant="outlined"
        />
      </HeaderStack>
      <SectionCard
        actions={
          canWrite && member
            ? [
                {
                  label: tAttendance("employees.actions.update"),
                  onClick: () => void handleEmployeeDialog(member),
                },
              ]
            : []
        }
        items={[
          { label: tAttendance("account"), value: employee.email },
          { label: tAttendance("jobTitle"), value: employee.jobTitle },
          {
            label: tAttendance("employmentType.label"),
            value: tAttendance(
              `employmentType.options.${employee.employmentType}`,
            ),
          },
          { label: tAttendance("hiredAt"), value: date(employee.hiredAt) },
          {
            label: tAttendance("terminatedAt"),
            value: date(employee.terminatedAt),
          },
          {
            label: tAttendance("terminationReason.label"),
            value:
              employee.terminationReason &&
              tAttendance(
                `terminationReason.options.${employee.terminationReason}`,
              ),
          },
          {
            label: tAttendance("legalStatus.label"),
            value: tAttendance(`legalStatus.options.${employee.legalStatus}`),
          },
          {
            label: tAttendance("workPermits.daysLeft"),
            value:
              member?.workPermitStatus &&
              statusValue(
                member.workPermitStatus,
                member.workPermitDaysLeft === null
                  ? tAttendance("workPermits.invalid")
                  : tAttendance("duration.days", {
                      days: member.workPermitDaysLeft,
                    }),
              ),
          },
          {
            label: tAttendance("restWeekdays.regularLeaveWeekday"),
            value: weekday(employee.regularLeaveWeekday),
          },
          {
            label: tAttendance("restWeekdays.restDayWeekday"),
            value: weekday(employee.restDayWeekday),
          },
        ]}
        title={tAttendance("employees.sections.basic")}
      />
      {scope.canReadLeave && (
        <BalancesCard
          action={
            <Button
              href={getHref("/attendance/leave/balances", {
                ...DEFAULT_PAGINATION_QUERY,
                organization: organizationSlug,
                quickFilterValue: employee.email,
              })}
              size="small"
              variant="outlined"
            >
              {tAttendance("employees.sections.manageLeave")}
            </Button>
          }
          balances={balances}
          leaveCases={leaveCases}
          parentalChildren={parentalChildren}
        />
      )}
      {scope.canManageTerms && (
        <SectionCard
          actions={[
            {
              label: tAttendance("employees.sections.editPay"),
              onClick: () => handleTermsDialog(employee.id),
            },
            ...(member
              ? [
                  {
                    label: tAttendance("withholding.identity.edit"),
                    onClick: () => handleTaxIdentityDialog(member),
                  },
                ]
              : []),
          ]}
          empty={tAttendance("employees.sections.payEmpty")}
          items={
            pay
              ? [
                  {
                    label: tAttendance("salary", {
                      currency,
                      salaryType: pay.salaryType,
                    }),
                    value: formatMoney(fromCents(pay.salaryCents), currency),
                  },
                  ...PAY_FIELDS.map((name) => ({
                    label: tAttendance(name, { currency }),
                    value: money(pay[`${name}Cents`]),
                  })),
                  ...(pay.insurance
                    ? (["laborBasis", "healthBasis"] as const).map((name) => ({
                        label: tAttendance(name, { currency }),
                        value:
                          pay.insurance?.[name] &&
                          format.number(pay.insurance[name]),
                      }))
                    : []),
                  {
                    label: tAttendance("effectiveFrom"),
                    value: dayjs(currentTerms.effectiveFrom)
                      .tz(STORE_TIMEZONE)
                      .format(monthFormat),
                  },
                ]
              : []
          }
          title={tAttendance("employees.sections.pay")}
        />
      )}
      {member && (
        <SectionCard
          actions={
            canWrite
              ? [
                  {
                    label: tAttendance("healthChecks.label"),
                    onClick: () => handleHealthChecksDialog(member),
                  },
                  {
                    label: tAttendance("hygieneTrainings.label"),
                    onClick: () => handleHygieneTrainingsDialog(member),
                  },
                ]
              : []
          }
          hint={
            member.hygieneTrainingMissedYears.length
              ? tAttendance("hygieneTrainings.status.missedYears", {
                  count: member.hygieneTrainingMissedYears.length,
                })
              : undefined
          }
          items={[
            {
              label: tAttendance("healthChecks.status.label"),
              value:
                member.healthCheckStatus &&
                statusValue(
                  member.healthCheckStatus,
                  member.healthCheckStatus === "invalid" ||
                    !member.healthCheckExpiresOn
                    ? tAttendance("healthChecks.status.options.invalid")
                    : tAttendance("healthChecks.status.until", {
                        date: storeDate(member.healthCheckExpiresOn),
                      }),
                ),
            },
            {
              label: tAttendance("hygieneTrainings.status.label"),
              value:
                member.hygieneTrainingStatus &&
                statusValue(
                  member.hygieneTrainingStatus,
                  tAttendance(
                    `hygieneTrainings.status.options.${member.hygieneTrainingStatus}`,
                  ),
                ),
            },
          ]}
          title={tAttendance("employees.sections.health")}
        />
      )}
      {scope.canManageChildren && member && (
        <SectionCard
          actions={[
            {
              disabled: isOwnReviewBlocked,
              label: tAttendance("employees.sections.editChildren"),
              onClick: () => handleChildrenDialog(member),
            },
          ]}
          empty={tAttendance("employees.sections.childrenEmpty")}
          hint={
            isOwnReviewBlocked
              ? tAttendance("errors.cannotReviewSelf")
              : undefined
          }
          items={parentalChildren.map(({ birthDate, label }) => ({
            label,
            value: `${tAttendance("childBirthDate")} ${date(birthDate)}`,
          }))}
          title={tAttendance("parentalChildren.label")}
        />
      )}
      <HeaderStack direction="row">
        {canViewAuditLog && (
          <Button
            href={getHref(`${pathname}/audit-logs`, {
              ...DEFAULT_PAGINATION_QUERY,
              organization: organizationSlug,
            })}
            size="small"
            startIcon={<History />}
          >
            {tAudit("title")}
          </Button>
        )}
        {canDelete && member?.deletable && (
          <Button
            color="error"
            onClick={() => handleDeleteEmployee(member)}
            size="small"
            startIcon={<Delete />}
          >
            {tAttendance("employees.actions.delete.title")}
          </Button>
        )}
      </HeaderStack>
    </>
  );
};

export default EmployeeProfile;
