"use client";

import { useTranslations } from "next-intl";
import { useCallback } from "react";

import LeaveCaseDialog from "@/app/[locale]/(app)/(dashboard)/attendance/LeaveCaseDialog";
import ReviewDialog from "@/app/[locale]/(app)/(dashboard)/attendance/(tabs)/pending/requests/ReviewDialog";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  AttendanceEmployeeSummary,
  AttendanceLeaveType,
  AttendanceRequest,
} from "@/types/attendance";

type ReviewStatus = "approved" | "rejected";

interface ReviewRequestOptions {
  canGrantLeaveCase: boolean;
  employees: AttendanceEmployeeSummary[];
  leaveTypes: AttendanceLeaveType[];
  mutate: () => void;
  organizationSlug: string;
}

export const useReviewRequest = ({
  canGrantLeaveCase,
  employees,
  leaveTypes,
  mutate,
  organizationSlug,
}: ReviewRequestOptions) => {
  const { setDialog } = useDialogStore((state) => state);

  const tAttendance = useTranslations("attendance");

  const reviewTitle = useCallback(
    (request: AttendanceRequest, status: ReviewStatus) =>
      tAttendance(
        request.status === "cancellationPending"
          ? status === "approved"
            ? "approveCancellation"
            : "rejectCancellation"
          : status === "approved"
            ? "approve"
            : "reject",
      ),
    [tAttendance],
  );

  const handleReview = useCallback(
    (request: AttendanceRequest, status: ReviewStatus) => {
      const grantsLeaveCase =
        canGrantLeaveCase &&
        status === "approved" &&
        request.status === "pending" &&
        !request.leaveCaseId &&
        !!leaveTypes.find(({ id }) => id === request.leaveTypeId)?.eventLeave;

      setDialog({
        confirmText: tAttendance(status === "approved" ? "approve" : "reject"),
        content: grantsLeaveCase ? (
          <LeaveCaseDialog
            employees={employees}
            leaveTypes={leaveTypes}
            mutate={mutate}
            organizationSlug={organizationSlug}
            parentalChildren={[]}
            request={request}
          />
        ) : (
          <ReviewDialog
            leaveTypes={leaveTypes}
            mutate={mutate}
            organizationSlug={organizationSlug}
            request={request}
            status={status}
          />
        ),
        formId: grantsLeaveCase
          ? "attendance-leave-case-form"
          : "attendance-review-form",
        open: true,
        title: reviewTitle(request, status),
      });
    },
    [
      canGrantLeaveCase,
      employees,
      leaveTypes,
      mutate,
      organizationSlug,
      reviewTitle,
      setDialog,
      tAttendance,
    ],
  );

  return { handleReview, reviewTitle };
};
