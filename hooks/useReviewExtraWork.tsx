"use client";

import { useTranslations } from "next-intl";
import { useCallback } from "react";

import ReviewDialog from "@/app/[locale]/(app)/(dashboard)/attendance/(tabs)/pending/requests/ReviewDialog";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { AttendanceShift } from "@/types/attendance";

export const useReviewExtraWork = (
  organizationSlug: string,
  mutate: () => void,
) => {
  const { setDialog } = useDialogStore((state) => state);

  const tAttendance = useTranslations("attendance");

  return useCallback(
    (shift: AttendanceShift, status: "approved" | "rejected") =>
      setDialog({
        confirmText: tAttendance("save"),
        content: (
          <ReviewDialog
            extraWork={{ shift, ...shift.unreviewedOvertime[0] }}
            mutate={mutate}
            organizationSlug={organizationSlug}
            status={status}
          />
        ),
        formId: "attendance-review-form",
        open: true,
        title: tAttendance(
          status === "approved"
            ? "shifts.actions.approveExtraWork"
            : "shifts.actions.rejectExtraWork",
        ),
      }),
    [mutate, organizationSlug, setDialog, tAttendance],
  );
};
