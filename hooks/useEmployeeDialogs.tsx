"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useCallback } from "react";

import EmployeeDialog from "@/app/[locale]/(app)/(dashboard)/attendance/(tabs)/settings/employees/EmployeeDialog";
import HealthChecksDialog from "@/app/[locale]/(app)/(dashboard)/attendance/(tabs)/settings/employees/HealthChecksDialog";
import HygieneTrainingsDialog from "@/app/[locale]/(app)/(dashboard)/attendance/(tabs)/settings/employees/HygieneTrainingsDialog";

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
  legalStatusObligations: AttendanceLegalStatusObligation[];
  mutate: () => void;
  organizationSlug: string;
}

export const useEmployeeDialogs = ({
  legalStatusObligations,
  mutate,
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

  return {
    handleEmployeeDialog,
    handleHealthChecksDialog,
    handleHygieneTrainingsDialog,
  };
};
