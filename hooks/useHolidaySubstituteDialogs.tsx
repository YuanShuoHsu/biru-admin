"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useCallback } from "react";

import SubstituteDialog from "@/app/[locale]/(app)/(dashboard)/attendance/(tabs)/pending/holiday-substitutes/SubstituteDialog";

import { DialogContentText } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { AttendanceHolidaySubstitute } from "@/types/attendance";

import { attendancePath } from "@/utils/attendance";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

export const useHolidaySubstituteDialogs = (
  organizationSlug: string,
  mutate: () => void,
) => {
  const { setDialog } = useDialogStore((state) => state);

  const tAttendance = useTranslations("attendance");

  const handleDesignate = useCallback(
    (row: AttendanceHolidaySubstitute) =>
      setDialog({
        confirmText: tAttendance("save"),
        content: (
          <SubstituteDialog
            mutate={mutate}
            organizationSlug={organizationSlug}
            row={row}
          />
        ),
        formId: "attendance-holiday-substitute-form",
        open: true,
        title: tAttendance("holidaySubstitutes.actions.designate"),
      }),
    [mutate, organizationSlug, setDialog, tAttendance],
  );

  const handleRevoke = useCallback(
    ({
      employeeName,
      holidayName,
      substituteId,
    }: AttendanceHolidaySubstitute) =>
      setDialog({
        content: (
          <DialogContentText>
            {tAttendance.rich("holidaySubstitutes.revokeConfirm", {
              bold: (chunks) => <strong>{chunks}</strong>,
              holiday: holidayName,
              name: employeeName,
            })}
          </DialogContentText>
        ),
        onConfirm: async () => {
          try {
            await fetcher(
              attendancePath(
                organizationSlug,
                "org",
                `holiday-substitutes/${substituteId}`,
              ),
              { method: "DELETE" },
            );

            enqueueSnackbar(
              tAttendance("holidaySubstitutes.substituteRevoked", {
                holiday: holidayName,
                name: employeeName,
              }),
              { variant: "success" },
            );
          } catch (error) {
            enqueueSnackbar(getErrorMessage(error), {
              variant: "error",
            });
          }

          mutate();
        },
        open: true,
        title: tAttendance("holidaySubstitutes.actions.revoke"),
      }),
    [mutate, organizationSlug, setDialog, tAttendance],
  );

  return { handleDesignate, handleRevoke };
};
