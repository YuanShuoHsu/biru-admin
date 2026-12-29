"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useFormatter, useTranslations } from "next-intl";
import useSWR, { mutate as mutateCache } from "swr";

import ActionListCard, { type ActionListItem } from "../../ActionListCard";
import RecordLinks from "../../RecordLinks";
import {
  getPendingItems,
  type PendingItems,
  type PendingScope,
} from "./definitions";

import { ATTENDANCE_PENDING_PATH } from "@/constants/attendance";
import { STORE_TIMEZONE } from "@/constants/timezone";

import { attendanceReviewCountsKey } from "@/hooks/useAttendanceReviewCounts";
import { useEmployeeDialogs } from "@/hooks/useEmployeeDialogs";
import { useHolidaySubstituteDialogs } from "@/hooks/useHolidaySubstituteDialogs";
import { useReviewExtraWork } from "@/hooks/useReviewExtraWork";
import { useReviewParentalReturn } from "@/hooks/useReviewParentalReturn";
import { useReviewRequest } from "@/hooks/useReviewRequest";

import { Alert, LinearProgress } from "@mui/material";

import type {
  AttendanceEmployeeSummary,
  AttendanceLeaveType,
  AttendanceLegalStatusObligation,
  AttendanceRequest,
} from "@/types/attendance";
import type { Organization } from "@/types/organizations";

import {
  formatPeriod,
  formatScheduledShift,
  formatShiftSwap,
  getStatutoryLeaveName,
} from "@/utils/attendance";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

interface PendingProps {
  canGrantLeaveCase?: boolean;
  employees?: AttendanceEmployeeSummary[];
  items?: PendingItems;
  leaveTypes?: AttendanceLeaveType[];
  legalStatusObligations?: AttendanceLegalStatusObligation[];
  loading?: boolean;
  organization?: Organization;
  recordPages?: string[];
  scope?: PendingScope;
}

const Pending = ({
  canGrantLeaveCase = false,
  employees = [],
  items: initialItems,
  leaveTypes = [],
  legalStatusObligations = [],
  loading = false,
  organization,
  recordPages = [],
  scope,
}: PendingProps) => {
  const organizationSlug = organization?.slug ?? "";

  const format = useFormatter();

  const tAttendance = useTranslations("attendance");
  const tCommon = useTranslations("common");

  const { data: items = initialItems, mutate: mutateItems } = useSWR(
    scope && ["attendance-pending", organizationSlug, scope],
    ([, slug, itemScope]: [string, string, PendingScope]) =>
      getPendingItems(slug, itemScope),
    { fallbackData: initialItems },
  );

  const mutate = () => {
    void mutateItems();
    void mutateCache(attendanceReviewCountsKey(organizationSlug));
  };

  const { handleReview, reviewTitle } = useReviewRequest({
    canGrantLeaveCase,
    employees,
    leaveTypes,
    mutate,
    organizationSlug,
  });
  const handleReviewExtraWork = useReviewExtraWork(organizationSlug, mutate);
  const { handleDesignate, handleRevoke } = useHolidaySubstituteDialogs(
    organizationSlug,
    mutate,
  );
  const handleReviewReturn = useReviewParentalReturn(organizationSlug, mutate);
  const {
    handleEmployeeDialog,
    handleHealthChecksDialog,
    handleHygieneTrainingsDialog,
  } = useEmployeeDialogs({ legalStatusObligations, mutate, organizationSlug });

  if (loading || !items) return <LinearProgress />;

  const date = (value: string) =>
    format.dateTime(dayjs.tz(value, STORE_TIMEZONE).toDate(), "date");

  const reasonOf = (reason?: string | null) =>
    reason && `${tAttendance("reason.label")}: ${reason}`;

  const requestNameOf = ({
    kind,
    leaveTypeName,
    leaveTypeStatutoryKind,
  }: AttendanceRequest) =>
    leaveTypeName && leaveTypeStatutoryKind
      ? getStatutoryLeaveName(tAttendance, {
          name: leaveTypeName,
          statutoryKind: leaveTypeStatutoryKind,
        })
      : tAttendance(`kind.options.${kind}`);

  const reviewActions = (
    labelOf: (status: "approved" | "rejected") => string,
    onReview: (status: "approved" | "rejected") => void,
  ): ActionListItem["actions"] => [
    {
      label: labelOf("approved"),
      onClick: () => onReview("approved"),
      variant: "contained",
    },
    { label: labelOf("rejected"), onClick: () => onReview("rejected") },
  ];

  const documents = [
    ...items.workPermits.map((member) => ({
      label: tAttendance("pending.workPermit"),
      member,
      onClick: handleEmployeeDialog,
      status:
        member.workPermitDaysLeft === null
          ? tAttendance("workPermits.invalid")
          : tAttendance("pending.daysLeft", {
              days: member.workPermitDaysLeft,
            }),
    })),
    ...items.healthChecks.map((member) => ({
      label: tAttendance("healthChecks.label"),
      member,
      onClick: handleHealthChecksDialog,
      status:
        member.healthCheckStatus === "invalid" || !member.healthCheckExpiresOn
          ? tAttendance("healthChecks.status.options.invalid")
          : tAttendance("healthChecks.status.until", {
              date: date(member.healthCheckExpiresOn),
            }),
    })),
    ...items.hygieneTrainings.map((member) => ({
      label: tAttendance("hygieneTrainings.label"),
      member,
      onClick: handleHygieneTrainingsDialog,
      status: tAttendance(
        `hygieneTrainings.status.options.${member.hygieneTrainingStatus ?? "invalid"}`,
      ),
    })),
  ];

  // 同一個人的到期項目合成一列
  const documentItems = Array.from(
    new Set(documents.map(({ member }) => member.userId)),
    (userId): ActionListItem => {
      const own = documents.filter(({ member }) => member.userId === userId);

      return {
        actions: own.map(({ label, member, onClick }) => ({
          label: tAttendance("pending.register", { name: label }),
          onClick: () => void onClick(member),
        })),
        details: own.map(({ label, status }) => `${label}: ${status}`),
        id: userId,
        title: own[0].member.name,
      };
    },
  );

  const cards: {
    collapsible?: boolean;
    items: ActionListItem[];
    title: string;
  }[] = [
    {
      items: items.requests.map((request) => ({
        actions: reviewActions(
          (status) => reviewTitle(request, status),
          (status) => handleReview(request, status),
        ),
        details: [
          formatPeriod(format, request.startsAt, request.endsAt, "dateTime"),
          formatShiftSwap(tAttendance, format, request),
          reasonOf(request.reason),
        ],
        id: request.id,
        title: `${request.employeeName}${tCommon("middleDot")}${requestNameOf(request)}`,
      })),
      title: tAttendance("pending.requests"),
    },
    {
      items: items.extraWork.map((shift) => ({
        actions: reviewActions(
          (status) => tAttendance(`pending.extraWork.${status}`),
          (status) => handleReviewExtraWork(shift, status),
        ),
        details: [
          ...shift.unreviewedOvertime.map(({ endsAt, startsAt }) =>
            formatPeriod(format, startsAt, endsAt, "dateTime"),
          ),
          `${tAttendance("scheduledTime")}: ${formatScheduledShift(format, shift)}`,
        ],
        id: shift.id,
        title: shift.employeeName,
      })),
      title: tAttendance("pending.extraWork.label"),
    },
    {
      items: items.substitutes.map((substitute) => ({
        actions: [
          substitute.owed
            ? {
                label: tAttendance("holidaySubstitutes.actions.designate"),
                onClick: () => handleDesignate(substitute),
              }
            : {
                label: tAttendance("holidaySubstitutes.actions.revoke"),
                onClick: () => handleRevoke(substitute),
              },
        ],
        details: [
          `${date(substitute.holidayDate)} ${substitute.holidayName}`,
          !substitute.owed && tAttendance("holidaySubstitutes.status.notOwed"),
        ],
        id: substitute.id,
        title: substitute.employeeName,
      })),
      title: tAttendance("pending.holidaySubstitutes"),
    },
    {
      items: items.parentalReturns.map((parentalReturn) => ({
        actions: reviewActions(
          (status) => tAttendance(status === "approved" ? "approve" : "reject"),
          (status) => handleReviewReturn(parentalReturn, status),
        ),
        details: [
          `${tAttendance("returnsAt")}: ${format.dateTime(new Date(parentalReturn.returnsAt), "date")}`,
          `${tAttendance("originalLeavePeriod")}: ${formatPeriod(format, parentalReturn.originalStartsAt, parentalReturn.originalEndsAt, "date")}`,
          reasonOf(parentalReturn.reason),
        ],
        id: parentalReturn.id,
        title: parentalReturn.employeeName,
      })),
      title: tAttendance("pending.parentalReturns"),
    },
    {
      collapsible: true,
      items: documentItems,
      title: tAttendance("pending.documents"),
    },
  ];

  const pendingCards = cards.filter(({ items }) => items.length);

  return (
    <>
      {pendingCards.length ? (
        pendingCards.map((card) => (
          <ActionListCard {...card} key={card.title} />
        ))
      ) : (
        <Alert severity="success">{tAttendance("pending.empty")}</Alert>
      )}
      {!!recordPages.length && (
        <RecordLinks
          label={tAttendance("pending.records")}
          paths={recordPages.map(
            (page) => `${ATTENDANCE_PENDING_PATH}/${page}`,
          )}
        />
      )}
    </>
  );
};

export default Pending;
