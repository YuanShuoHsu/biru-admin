import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";

import { MAX_PAGE_SIZE } from "@/constants/pagination";
import { STORE_TIMEZONE } from "@/constants/timezone";

import type { AttendanceEmployeeFilterField } from "@/types/attendance";

import {
  getAttendanceContext,
  getAttendanceHolidaySubstitutes,
  getAttendanceMembers,
  getAttendanceParentalReturns,
  getAttendanceRequests,
  getAttendanceShifts,
} from "@/utils/attendance";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

export interface PendingScope {
  canReviewParentalReturns: boolean;
  canReviewRequests: boolean;
  canUpdateEmployees: boolean;
  canUpdateShifts: boolean;
}

const getSubstitutes = async (organizationSlug: string, init?: RequestInit) => {
  const year = dayjs().tz(STORE_TIMEZONE).year();

  const [undesignated, designated] = await Promise.all(
    (["isEmpty", "isNotEmpty"] as const).map((filterOperator) =>
      getAttendanceHolidaySubstitutes(
        organizationSlug,
        year,
        {
          filterField: "substituteStartsAt",
          filterOperator,
          pageSize: MAX_PAGE_SIZE,
        },
        init,
      ),
    ),
  );

  return [
    ...undesignated.substitutes,
    ...designated.substitutes.filter(({ owed }) => !owed),
  ];
};

const getMembersDue = async (
  organizationSlug: string,
  filterField: AttendanceEmployeeFilterField,
  init?: RequestInit,
) => {
  const { members } = await getAttendanceMembers(
    organizationSlug,
    {
      filterField,
      filterOperator: "isAnyOf",
      filterValue: "expiring,invalid",
      pageSize: MAX_PAGE_SIZE,
    },
    init,
  );

  return members;
};

// 範圍和選單上的待處理數量（review-counts）一致
export const getPendingItems = async (
  organizationSlug: string,
  {
    canReviewParentalReturns,
    canReviewRequests,
    canUpdateEmployees,
    canUpdateShifts,
  }: PendingScope,
  init?: RequestInit,
) => {
  const [
    { employee, selfReviewAllowed },
    { requests },
    { shifts },
    substitutes,
    { parentalReturns },
    healthChecks,
    hygieneTrainings,
    workPermits,
  ] = await Promise.all([
    getAttendanceContext(organizationSlug, init),
    canReviewRequests
      ? getAttendanceRequests(
          organizationSlug,
          "org",
          {
            filterField: "status",
            filterOperator: "isAnyOf",
            filterValue: "pending,cancellationPending",
            pageSize: MAX_PAGE_SIZE,
            sortBy: "startsAt",
            sortDirection: "asc",
          },
          init,
        )
      : { requests: [] },
    canReviewRequests
      ? getAttendanceShifts(
          organizationSlug,
          "org",
          {
            pageSize: MAX_PAGE_SIZE,
            sortBy: "startsAt",
            sortDirection: "asc",
          },
          init,
          "unreviewedOvertime",
        )
      : { shifts: [] },
    canUpdateShifts ? getSubstitutes(organizationSlug, init) : [],
    canReviewParentalReturns
      ? getAttendanceParentalReturns(
          organizationSlug,
          "org",
          {
            filterField: "status",
            filterOperator: "is",
            filterValue: "pending",
            pageSize: MAX_PAGE_SIZE,
            sortBy: "returnsAt",
            sortDirection: "asc",
          },
          init,
        )
      : { parentalReturns: [] },
    ...(
      [
        "healthCheckStatus",
        "hygieneTrainingStatus",
        "workPermitStatus",
      ] as const
    ).map((field) =>
      canUpdateEmployees ? getMembersDue(organizationSlug, field, init) : [],
    ),
  ]);

  return {
    extraWork: shifts.filter(
      ({ employeeId }) =>
        selfReviewAllowed.attendanceRequest || employeeId !== employee?.id,
    ),
    healthChecks,
    hygieneTrainings,
    parentalReturns: parentalReturns.filter(
      ({ employeeId }) =>
        selfReviewAllowed.parentalReturn || employeeId !== employee?.id,
    ),
    requests: requests.filter(({ reviewable }) => reviewable),
    substitutes,
    workPermits,
  };
};

export type PendingItems = Awaited<ReturnType<typeof getPendingItems>>;
