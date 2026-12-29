"use client";

import dayjs from "dayjs";
import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useCallback } from "react";
import useSWR from "swr";

import BatchReviewDialog from "@/app/[locale]/(app)/(dashboard)/attendance/BatchReviewDialog";
import BlockerList from "@/app/[locale]/(app)/(dashboard)/attendance/(tabs)/payroll/statements/BlockerList";
import DraftDialog from "@/app/[locale]/(app)/(dashboard)/attendance/(tabs)/payroll/statements/DraftDialog";
import TermsDialog from "@/app/[locale]/(app)/(dashboard)/attendance/(tabs)/payroll/statements/TermsDialog";

import { useMonthFormat } from "@/hooks/useMonthFormat";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  AttendanceEmployeeSummary,
  PayrollEarningInput,
  PayrollEarningType,
  PayrollStatement,
  PayrollTerms,
} from "@/types/attendance";

import { payrollPath } from "@/utils/attendance";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

interface PayrollDialogsOptions {
  canManageTerms: boolean;
  currency: string;
  earningTypes?: PayrollEarningType[];
  employees: Pick<
    AttendanceEmployeeSummary,
    | "email"
    | "employmentInsuranceEligible"
    | "id"
    | "name"
    | "pensionApplicable"
  >[];
  mutate: () => void;
  organizationSlug: string;
  terms: PayrollTerms[];
}

export const usePayrollDialogs = ({
  canManageTerms,
  currency,
  earningTypes = [],
  employees,
  mutate,
  organizationSlug,
  terms: initialTerms,
}: PayrollDialogsOptions) => {
  const { setDialog } = useDialogStore((state) => state);

  const tAttendance = useTranslations("attendance");
  const tCommon = useTranslations("common");

  const monthFormat = useMonthFormat();

  const { data: terms = initialTerms, mutate: mutateTerms } = useSWR<
    PayrollTerms[]
  >(canManageTerms && payrollPath(organizationSlug, "org", "terms"), fetcher, {
    fallbackData: initialTerms,
  });

  const handleTermsDialog = useCallback(
    (employeeId?: string, effectiveMonth?: string) =>
      setDialog({
        confirmText: tAttendance("save"),
        content: (
          <TermsDialog
            currency={currency}
            effectiveMonth={effectiveMonth}
            employeeId={employeeId}
            employees={employees}
            mutate={() => {
              void mutateTerms();

              mutate();
            }}
            organizationSlug={organizationSlug}
            terms={terms}
          />
        ),
        formId: "payroll-terms-form",
        open: true,
        showConfirm: true,
        title: tAttendance("payrollTerms"),
      }),
    [
      currency,
      employees,
      mutate,
      mutateTerms,
      organizationSlug,
      setDialog,
      tAttendance,
      terms,
    ],
  );

  const handleDraftDialog = useCallback(
    async (month: string, employeeId?: string, reason?: string) => {
      let earnings: PayrollEarningInput[] = [];

      // 試算會整批換掉加給，先帶入已登錄的項目
      if (employeeId && earningTypes.length) {
        try {
          earnings = await fetcher<PayrollEarningInput[]>(
            `${payrollPath(organizationSlug, "org", "earnings")}?${new URLSearchParams({ employeeId, month })}`,
          );
        } catch (error) {
          enqueueSnackbar(getErrorMessage(error), { variant: "error" });
          return;
        }
      }

      setDialog({
        confirmText: tAttendance("payroll.actions.draft"),
        content: (
          <DraftDialog
            currency={currency}
            earnings={earnings}
            earningTypes={earningTypes}
            employeeId={employeeId}
            employees={employees}
            month={month}
            mutate={mutate}
            organizationSlug={organizationSlug}
            reason={reason}
          />
        ),
        formId: "payroll-draft-form",
        open: true,
        title: tAttendance("payroll.actions.draft"),
      });
    },
    [
      currency,
      earningTypes,
      employees,
      mutate,
      organizationSlug,
      setDialog,
      tAttendance,
    ],
  );

  const handleTransitionDialog = useCallback(
    (
      statements: PayrollStatement[],
      action: "publish" | "review",
      onDone?: () => void,
    ) =>
      setDialog({
        confirmText: tAttendance(`payroll.actions.${action}`),
        content: (
          <BatchReviewDialog
            labels={Object.fromEntries(
              statements.map(({ employeeName, id, month }) => [
                id,
                `${employeeName}${tCommon("middleDot")}${dayjs(month).format(monthFormat)}`,
              ]),
            )}
            method="PATCH"
            mutate={() => {
              onDone?.();

              mutate();
            }}
            path={`${payrollPath(organizationSlug, "org", "statements")}/${action}`}
            succeededMessage={(count) =>
              tAttendance(
                action === "publish"
                  ? "payroll.publishedCount"
                  : "payroll.reviewedCount",
                { count },
              )
            }
            violations={
              action === "review"
                ? Object.fromEntries(
                    statements.map(({ id, snapshot }) => [
                      id,
                      snapshot.violations ?? [],
                    ]),
                  )
                : undefined
            }
          />
        ),
        formId: "attendance-batch-review-form",
        open: true,
        title: tAttendance(`payroll.actions.${action}`),
      }),
    [monthFormat, mutate, organizationSlug, setDialog, tAttendance, tCommon],
  );

  const handleBlockersDialog = useCallback(
    (statement: PayrollStatement) =>
      setDialog({
        content: (
          <BlockerList
            codes={statement.snapshot.blockers}
            employeeName={statement.employeeName}
            month={statement.month}
            onEditTerms={
              canManageTerms
                ? () => handleTermsDialog(statement.employeeId, statement.month)
                : undefined
            }
          />
        ),
        open: true,
        showConfirm: false,
        title: tAttendance("errors.payrollBlocked"),
      }),
    [canManageTerms, handleTermsDialog, setDialog, tAttendance],
  );

  return {
    handleBlockersDialog,
    handleDraftDialog,
    handleTermsDialog,
    handleTransitionDialog,
  };
};
