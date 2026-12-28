"use client";

import { useTranslations } from "next-intl";
import { useCallback } from "react";

import ReturnReviewDialog from "@/app/[locale]/(app)/(dashboard)/attendance/ParentalReturns/ReturnReviewDialog";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { AttendanceParentalReturn } from "@/types/attendance";

export const useReviewParentalReturn = (
  organizationSlug: string,
  mutate: () => void,
) => {
  const { setDialog } = useDialogStore((state) => state);

  const tAttendance = useTranslations("attendance");

  return useCallback(
    (
      parentalReturn: AttendanceParentalReturn,
      status: "approved" | "rejected",
    ) =>
      setDialog({
        confirmText: tAttendance(status === "approved" ? "approve" : "reject"),
        content: (
          <ReturnReviewDialog
            mutate={mutate}
            organizationSlug={organizationSlug}
            parentalReturn={parentalReturn}
            status={status}
          />
        ),
        formId: "attendance-return-review-form",
        open: true,
        title: tAttendance(status === "approved" ? "approve" : "reject"),
      }),
    [mutate, organizationSlug, setDialog, tAttendance],
  );
};
