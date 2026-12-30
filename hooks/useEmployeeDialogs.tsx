"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useCallback } from "react";

import TaxIdentityDialog from "@/app/[locale]/(app)/(dashboard)/attendance/(tabs)/payroll/withholding/TaxIdentityDialog";
import ChildrenDialog from "@/app/[locale]/(app)/(dashboard)/attendance/(tabs)/settings/employees/ChildrenDialog";
import EmployeeDialog from "@/app/[locale]/(app)/(dashboard)/attendance/(tabs)/settings/employees/EmployeeDialog";
import HealthChecksDialog from "@/app/[locale]/(app)/(dashboard)/attendance/(tabs)/settings/employees/HealthChecksDialog";
import HygieneTrainingsDialog from "@/app/[locale]/(app)/(dashboard)/attendance/(tabs)/settings/employees/HygieneTrainingsDialog";

import { DialogContentText } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  AttendanceEmployee,
  AttendanceLegalStatusObligation,
  AttendanceMember,
} from "@/types/attendance";

import { attendancePath } from "@/utils/attendance";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

interface EmployeeDialogsOptions {
  canDeleteChildren?: boolean;
  canUpdateChildren?: boolean;
  legalStatusObligations: AttendanceLegalStatusObligation[];
  mutate: () => void;
  onDeleted?: () => void;
  organizationSlug: string;
}

export const useEmployeeDialogs = ({
  canDeleteChildren = false,
  canUpdateChildren = false,
  legalStatusObligations,
  mutate,
  onDeleted,
  organizationSlug,
}: EmployeeDialogsOptions) => {
  const { setDialog } = useDialogStore((state) => state);

  const tAttendance = useTranslations("attendance");

  const handleEmployeeDialog = useCallback(
    async (member: AttendanceMember) => {
      let employee: AttendanceEmployee | undefined;

      if (member.employee) {
        try {
          employee = await fetcher<AttendanceEmployee>(
            attendancePath(
              organizationSlug,
              "org",
              `employees/${member.employee.id}`,
            ),
          );
        } catch (error) {
          enqueueSnackbar(getErrorMessage(error), { variant: "error" });
          return;
        }
      }

      setDialog({
        confirmText: tAttendance("save"),
        content: (
          <EmployeeDialog
            employee={employee}
            legalStatusObligations={legalStatusObligations}
            member={member}
            mutate={mutate}
            organizationSlug={organizationSlug}
          />
        ),
        formId: "attendance-employee-form",
        open: true,
        showConfirm: true,
        title: tAttendance(
          employee ? "employees.actions.update" : "employees.actions.create",
        ),
      });
    },
    [legalStatusObligations, mutate, organizationSlug, setDialog, tAttendance],
  );

  const handleHealthChecksDialog = useCallback(
    ({ employee, name }: AttendanceMember) =>
      employee &&
      setDialog({
        confirmText: tAttendance("healthChecks.actions.create"),
        content: (
          <HealthChecksDialog
            employee={{ id: employee.id, name }}
            mutate={mutate}
            organizationSlug={organizationSlug}
          />
        ),
        formId: "attendance-health-check-form",
        open: true,
        title: tAttendance("healthChecks.title", { name }),
      }),
    [mutate, organizationSlug, setDialog, tAttendance],
  );

  const handleHygieneTrainingsDialog = useCallback(
    ({ employee, name }: AttendanceMember) =>
      employee &&
      setDialog({
        confirmText: tAttendance("hygieneTrainings.actions.create"),
        content: (
          <HygieneTrainingsDialog
            employee={{ id: employee.id, name }}
            mutate={mutate}
            organizationSlug={organizationSlug}
          />
        ),
        formId: "attendance-hygiene-training-form",
        open: true,
        title: tAttendance("hygieneTrainings.title", { name }),
      }),
    [mutate, organizationSlug, setDialog, tAttendance],
  );

  const handleTaxIdentityDialog = useCallback(
    ({ employee, name }: AttendanceMember) =>
      employee &&
      setDialog({
        confirmText: tAttendance("save"),
        content: (
          <TaxIdentityDialog
            employeeId={employee.id}
            foreign={employee.foreignTaxIdentityRequired}
            mutate={mutate}
            organizationSlug={organizationSlug}
          />
        ),
        formId: "payroll-tax-identity-form",
        open: true,
        title: tAttendance("withholding.identity.title", { name }),
      }),
    [mutate, organizationSlug, setDialog, tAttendance],
  );

  const handleChildrenDialog = useCallback(
    ({ email, employee, name }: AttendanceMember) =>
      employee &&
      setDialog({
        confirmText: tAttendance("parentalChildren.actions.create"),
        content: (
          <ChildrenDialog
            canDelete={canDeleteChildren}
            canUpdate={canUpdateChildren}
            employee={{ email, id: employee.id, name }}
            mutate={mutate}
            organizationSlug={organizationSlug}
          />
        ),
        formId: "attendance-child-form",
        open: true,
        title: tAttendance("parentalChildren.title", { name }),
      }),
    [
      canDeleteChildren,
      canUpdateChildren,
      mutate,
      organizationSlug,
      setDialog,
      tAttendance,
    ],
  );

  const handleDeleteEmployee = useCallback(
    ({ employee, name }: AttendanceMember) =>
      employee &&
      setDialog({
        content: (
          <DialogContentText>
            {tAttendance.rich("employees.actions.delete.confirm", {
              bold: (chunks) => <strong>{chunks}</strong>,
              name,
            })}
          </DialogContentText>
        ),
        onConfirm: async () => {
          try {
            await fetcher(
              attendancePath(
                organizationSlug,
                "org",
                `employees/${employee.id}`,
              ),
              { method: "DELETE" },
            );

            enqueueSnackbar(
              tAttendance("employees.actions.delete.success", { name }),
              { variant: "success" },
            );

            onDeleted?.();
          } catch (error) {
            enqueueSnackbar(getErrorMessage(error), {
              variant: "error",
            });

            mutate();
          }
        },
        open: true,
        title: tAttendance("employees.actions.delete.title"),
      }),
    [mutate, onDeleted, organizationSlug, setDialog, tAttendance],
  );

  return {
    handleChildrenDialog,
    handleDeleteEmployee,
    handleEmployeeDialog,
    handleHealthChecksDialog,
    handleHygieneTrainingsDialog,
    handleTaxIdentityDialog,
  };
};
