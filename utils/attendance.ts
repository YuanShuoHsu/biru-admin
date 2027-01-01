import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import type { useFormatter, useTranslations } from "next-intl";
import { cache } from "react";

import { ATTENDANCE_NAV_GROUPS } from "@/constants/attendance";
import { MAX_PAGE_SIZE } from "@/constants/pagination";
import { PLATFORM_TIMEZONE, STORE_TIMEZONE } from "@/constants/timezone";

import type { GridColDef } from "@mui/x-data-grid";

import {
  payrollDeductionLineCodeValues,
  payrollEarningLineCodeValues,
  payrollEmployerCostCodeValues,
} from "@/types/api";
import type {
  AttendanceAnnualLeaveNotice,
  AttendanceAnnualLeaveNoticeFilterField,
  AttendanceAnnualLeaveNoticeSortField,
  AttendanceAvailability,
  AttendanceCalendarDayKinds,
  AttendanceClaimableShift,
  AttendanceContext,
  AttendanceEmployeeAvailability,
  AttendanceEmployeeSummary,
  AttendanceEmployeeFilterField,
  AttendanceEmployeeLeave,
  AttendanceEmployeeLeaveFilterField,
  AttendanceEmployeeLeaveSortField,
  AttendanceEmployeeSortField,
  AttendanceHolidaySubstituteFilterField,
  AttendanceHolidaySubstitutePage,
  AttendanceHolidaySubstituteSortField,
  AttendanceLeaveBalance,
  AttendanceLeaveBalanceFilterField,
  AttendanceLeaveBalanceSortField,
  AttendanceLeaveCase,
  AttendanceLeaveCaseFilterField,
  AttendanceLeaveCaseSortField,
  AttendanceLeaveType,
  AttendanceLeaveTypeFilterField,
  AttendanceLeaveTypeSortField,
  AttendanceLegalStatusObligation,
  AttendanceMember,
  AttendanceOpenShift,
  AttendanceOtherStoreShift,
  AttendanceParentalChild,
  AttendanceParentalChildFilterField,
  AttendanceParentalChildSortField,
  AttendanceParentalReturn,
  AttendanceParentalReturnFilterField,
  AttendanceParentalReturnSortField,
  AttendanceRequest,
  AttendanceRequestFilterField,
  AttendanceRequestSortField,
  AttendanceReviewCounts,
  AttendanceSettings,
  AttendanceShift,
  AttendanceShiftDraft,
  AttendanceShiftFilterField,
  AttendanceShiftSortField,
  AttendanceShiftType,
  AttendanceShiftTypeFilterField,
  AttendanceShiftTypeSortField,
  AttendanceStoreTravel,
  AttendanceTeam,
  OccupationalIndustryRate,
  MyWithholdingCertificate,
  PayrollEarningType,
  PayrollEarningTypeFilterField,
  PayrollEarningTypeSortField,
  PayrollRuleSet,
  PayrollStatement,
  PayrollStatementListItem,
  PayrollStatementFilterField,
  PayrollStatementSortField,
  PayrollTerms,
  PayrollWithholdingSummary,
} from "@/types/attendance";

import { getGridSearchParams, type GridQuery } from "@/utils/dataGrid";
import { type FetchError, fetcher } from "@/utils/fetcher";
import { isPathWithin } from "@/utils/href";
import {
  DAYS,
  parseOpeningHours,
  serializeOpeningHours,
} from "@/utils/openingHours";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

export const weekdayDate = (day: number) =>
  dayjs().tz(PLATFORM_TIMEZONE).day(day).toDate();

export const WEEK_DAYS = 7;

export const ATTENDANCE_CALENDAR_VIEWS = [
  "day",
  "week",
  "month",
  "agenda",
] as const;

export type AttendanceCalendarView = (typeof ATTENDANCE_CALENDAR_VIEWS)[number];

export const ATTENDANCE_SCHEDULE_VIEWS = [
  "roster",
  ...ATTENDANCE_CALENDAR_VIEWS,
] as const;

export type AttendanceScheduleView = (typeof ATTENDANCE_SCHEDULE_VIEWS)[number];

export const DEFAULT_ATTENDANCE_SCHEDULE_VIEW: AttendanceScheduleView =
  "roster";

export const ATTENDANCE_AGENDA_DAYS = 12;

// 打年份途中會經過西元 202 年這類年份，當時台北不是整整 +8，直接換算會早 6 分鐘而少一天，所以用畫面上的日期重組
export const toStoreDate = (
  value: dayjs.Dayjs | null,
  format = "YYYY-MM-DD",
) =>
  value?.isValid()
    ? dayjs.tz(value.format(format), STORE_TIMEZONE).toISOString()
    : "";

export const attendanceCalendarDate = (date?: string) =>
  (date && /^\d{4}-\d{2}-\d{2}$/.test(date)
    ? dayjs.tz(date, STORE_TIMEZONE)
    : dayjs().tz(STORE_TIMEZONE)
  ).format("YYYY-MM-DD");

const sundayOf = (day: dayjs.Dayjs) => day.subtract(day.day(), "day");

export const attendanceCalendarRange = (
  view: AttendanceScheduleView,
  date: string,
) => {
  const day = dayjs.tz(date, STORE_TIMEZONE);

  switch (view) {
    case "day":
      return { from: day, to: day.add(1, "day") };
    case "roster":
    case "week":
      return { from: sundayOf(day), to: sundayOf(day).add(WEEK_DAYS, "day") };
    case "month":
      return {
        from: sundayOf(day.startOf("month")),
        to: sundayOf(day.endOf("month").startOf("day")).add(WEEK_DAYS, "day"),
      };
    case "agenda":
      return { from: day, to: day.add(ATTENDANCE_AGENDA_DAYS, "day") };
  }
};

type AttendanceScope = "org" | "me";

const getGrid = async <
  Row,
  FilterField extends string,
  SortField extends string,
>(
  path: string,
  query: GridQuery<FilterField, SortField>,
  init?: RequestInit,
  extraParams?: Record<string, string>,
) => {
  const params = getGridSearchParams(query);

  for (const [key, value] of Object.entries(extraParams ?? {}))
    params.set(key, value);

  const result = await fetcher<{ data: Row[]; total: number }>(
    `${path}?${params.toString()}`,
    init,
  );

  return {
    data: Array.isArray(result.data) ? result.data : [],
    total: result.total || 0,
  };
};

export const attendancePath = (
  organizationSlug: string,
  scope: AttendanceScope,
  resource: string,
) =>
  `/api/organizations/${organizationSlug}/attendance/${scope === "me" ? "me/" : ""}${resource}`;

export const attendanceReviewCountsKey = (organizationSlug: string) =>
  attendancePath(organizationSlug, "org", "review-counts");

export const getAttendanceReviewCounts = cache(
  (organizationSlug: string, init?: RequestInit) =>
    fetcher<AttendanceReviewCounts>(
      attendanceReviewCountsKey(organizationSlug),
      init,
    ),
);

// 只算等主管決定的事；證件、健檢和訓練到期只列在待處理頁
const DECISION_COUNTS = [
  "requests",
  "parentalReturns",
  "extraWork",
  "holidaySubstitutes",
] as const satisfies (keyof AttendanceReviewCounts)[];

export const sumDecisionCounts = (counts: AttendanceReviewCounts) =>
  DECISION_COUNTS.reduce((sum, key) => sum + counts[key], 0);

export const getAttendanceContext = cache(
  (organizationSlug: string, init?: RequestInit) =>
    fetcher<AttendanceContext>(
      attendancePath(organizationSlug, "org", "context"),
      init,
    ),
);

export const getMyAttendanceAvailability = cache(
  (organizationSlug: string, init?: RequestInit) =>
    fetcher<AttendanceAvailability>(
      attendancePath(organizationSlug, "me", "availability"),
      init,
    ),
);

export const getAttendanceEmployeeAvailability = cache(
  (organizationSlug: string, init?: RequestInit) =>
    fetcher<AttendanceEmployeeAvailability[]>(
      attendancePath(organizationSlug, "org", "availability"),
      init,
    ),
);

export const attendanceStaffingForecastPath = (
  organizationSlug: string,
  week: string,
) =>
  `${attendancePath(organizationSlug, "org", "staffing-forecast")}?${new URLSearchParams({ week })}`;

export const getStaffShortage = (required: number, scheduled: number) =>
  Math.floor(required - scheduled);

export const toClockEndTime = (endTime: string) =>
  endTime === "24:00" ? "00:00" : endTime;

export const toAvailabilityEndTime = (endTime: string) =>
  endTime === "00:00" ? "24:00" : endTime;

export const toAvailabilityHours = (weekly: AttendanceAvailability["weekly"]) =>
  serializeOpeningHours(
    parseOpeningHours(
      weekly
        .map(
          ({ endTime, startTime, weekday }) =>
            `${DAYS[(weekday + 6) % WEEK_DAYS]} ${startTime}-${toClockEndTime(endTime)}`,
        )
        .join("\n"),
    ),
  );

export const toWeeklyAvailability = (
  hours: string,
): AttendanceAvailability["weekly"] =>
  parseOpeningHours(hours).flatMap(({ days, endTime, startTime }) =>
    days.map((day) => ({
      endTime: toAvailabilityEndTime(endTime),
      startTime,
      weekday: (DAYS.indexOf(day) + 1) % WEEK_DAYS,
    })),
  );

export const getAttendanceMembers = cache(
  async (
    organizationSlug: string,
    query: GridQuery<
      AttendanceEmployeeFilterField,
      AttendanceEmployeeSortField
    > = {},
    init?: RequestInit,
  ) => {
    const { data: members, total } = await getGrid<
      AttendanceMember,
      AttendanceEmployeeFilterField,
      AttendanceEmployeeSortField
    >(attendancePath(organizationSlug, "org", "members"), query, init);

    return { members, total };
  },
);

const PAYROLL_SETTINGS = ["payday", "occupationalIndustryCode"] as const;

export type PayrollSetting = (typeof PAYROLL_SETTINGS)[number];

export const getMissingPayrollSettings = (
  settings: AttendanceSettings | null,
): PayrollSetting[] => PAYROLL_SETTINGS.filter((key) => !settings?.[key]);

export const getAttendanceSettings = cache(
  async (organizationSlug: string, init?: RequestInit) => {
    try {
      return await fetcher<AttendanceSettings>(
        attendancePath(organizationSlug, "org", "settings"),
        init,
      );
    } catch (error) {
      if ((error as FetchError).status === 404) return null;
      throw error;
    }
  },
);

export const getAttendanceStoreTravels = cache(
  (organizationSlug: string, init?: RequestInit) =>
    fetcher<AttendanceStoreTravel[]>(
      attendancePath(organizationSlug, "org", "settings/store-travels"),
      init,
    ),
);

export const getAttendanceLegalStatusObligations = cache(
  (organizationSlug: string, init?: RequestInit) =>
    fetcher<AttendanceLegalStatusObligation[]>(
      attendancePath(organizationSlug, "org", "legal-status-obligations"),
      init,
    ),
);

export const getOccupationalIndustryRates = cache(
  (organizationSlug: string, init?: RequestInit) =>
    fetcher<OccupationalIndustryRate[]>(
      attendancePath(organizationSlug, "org", "occupational-industries"),
      init,
    ),
);

export const SCHEDULABLE_EMPLOYEES_QUERY: GridQuery<
  AttendanceEmployeeFilterField,
  AttendanceEmployeeSortField
> = {
  pageSize: MAX_PAGE_SIZE,
  filterField: "status",
  filterOperator: "isAnyOf",
  filterValue: "active,upcoming",
};

export const getAttendanceEmployees = cache(
  async (
    organizationSlug: string,
    query: GridQuery<
      AttendanceEmployeeFilterField,
      AttendanceEmployeeSortField
    > = {},
    init?: RequestInit,
  ) => {
    const { data: employees, total } = await getGrid<
      AttendanceEmployeeSummary,
      AttendanceEmployeeFilterField,
      AttendanceEmployeeSortField
    >(attendancePath(organizationSlug, "org", "employees"), query, init);

    return { employees, total };
  },
);

export type AttendanceShiftFilter =
  | "incompleteAttendance"
  | "unreviewedOvertime";

export const getAttendanceShifts = cache(
  async (
    organizationSlug: string,
    scope: AttendanceScope,
    query: GridQuery<AttendanceShiftFilterField, AttendanceShiftSortField> = {},
    init?: RequestInit,
    shiftFilter?: AttendanceShiftFilter,
  ) => {
    const { data: shifts, total } = await getGrid<
      AttendanceShift,
      AttendanceShiftFilterField,
      AttendanceShiftSortField
    >(
      attendancePath(organizationSlug, scope, "shifts"),
      query,
      init,
      shiftFilter ? { [shiftFilter]: "true" } : undefined,
    );

    return { shifts, total };
  },
);

export const attendanceCalendarPath = (
  organizationSlug: string,
  resource: "day-kinds" | "leaves" | "shifts",
  from: string,
  to: string,
) =>
  `${attendancePath(organizationSlug, "org", `${resource}/calendar`)}?${new URLSearchParams({ from, to })}`;

export const attendanceShiftDraftsPath = (
  organizationSlug: string,
  from: string,
  to: string,
) =>
  `${attendancePath(organizationSlug, "org", "shift-drafts")}?${new URLSearchParams({ from, to })}`;

export const getAttendanceShiftTypes = cache(
  async (
    organizationSlug: string,
    query: GridQuery<
      AttendanceShiftTypeFilterField,
      AttendanceShiftTypeSortField
    > = {},
    init?: RequestInit,
  ) => {
    const { data: shiftTypes, total } = await getGrid<
      AttendanceShiftType,
      AttendanceShiftTypeFilterField,
      AttendanceShiftTypeSortField
    >(attendancePath(organizationSlug, "org", "shift-types"), query, init);

    return { shiftTypes, total };
  },
);

export const getAttendanceTeams = cache(
  (organizationSlug: string, init?: RequestInit) =>
    fetcher<AttendanceTeam[]>(
      attendancePath(organizationSlug, "org", "teams"),
      init,
    ),
);

const getAttendanceCalendar = <T>(
  organizationSlug: string,
  resource: Parameters<typeof attendanceCalendarPath>[1],
  from: string,
  to: string,
  init?: RequestInit,
) =>
  fetcher<T>(
    attendanceCalendarPath(organizationSlug, resource, from, to),
    init,
  );

export const getAttendanceCalendarShifts = cache(
  (organizationSlug: string, from: string, to: string, init?: RequestInit) =>
    getAttendanceCalendar<AttendanceShift[]>(
      organizationSlug,
      "shifts",
      from,
      to,
      init,
    ),
);

export const attendanceOtherStoreShiftsPath = (
  organizationSlug: string,
  from: string,
  to: string,
) =>
  `${attendancePath(organizationSlug, "org", "shifts/other-stores")}?${new URLSearchParams({ from, to })}`;

export const getAttendanceOtherStoreShifts = cache(
  (organizationSlug: string, from: string, to: string, init?: RequestInit) =>
    fetcher<AttendanceOtherStoreShift[]>(
      attendanceOtherStoreShiftsPath(organizationSlug, from, to),
      init,
    ),
);

export const attendanceOpenShiftsPath = (
  organizationSlug: string,
  from: string,
  to: string,
) =>
  `${attendancePath(organizationSlug, "org", "open-shifts")}?${new URLSearchParams({ from, to })}`;

export const getAttendanceOpenShifts = cache(
  (organizationSlug: string, from: string, to: string, init?: RequestInit) =>
    fetcher<AttendanceOpenShift[]>(
      attendanceOpenShiftsPath(organizationSlug, from, to),
      init,
    ),
);

export const getClaimableShifts = cache(
  (organizationSlug: string, init?: RequestInit) =>
    fetcher<AttendanceClaimableShift[]>(
      attendancePath(organizationSlug, "me", "open-shifts"),
      init,
    ),
);

export const getAttendanceShiftDrafts = cache(
  (organizationSlug: string, from: string, to: string, init?: RequestInit) =>
    fetcher<AttendanceShiftDraft[]>(
      attendanceShiftDraftsPath(organizationSlug, from, to),
      init,
    ),
);

export const getAttendanceCalendarDayKinds = cache(
  (organizationSlug: string, from: string, to: string, init?: RequestInit) =>
    getAttendanceCalendar<AttendanceCalendarDayKinds>(
      organizationSlug,
      "day-kinds",
      from,
      to,
      init,
    ),
);

export const getAttendanceCalendarLeaves = cache(
  (organizationSlug: string, from: string, to: string, init?: RequestInit) =>
    getAttendanceCalendar<AttendanceRequest[]>(
      organizationSlug,
      "leaves",
      from,
      to,
      init,
    ),
);

export const getAttendancePunchableShifts = cache(
  (organizationSlug: string, init?: RequestInit) =>
    fetcher<AttendanceShift[]>(
      attendancePath(organizationSlug, "me", "shifts/punchable"),
      init,
    ),
);

export const getAttendanceRequests = cache(
  async (
    organizationSlug: string,
    scope: AttendanceScope,
    query: GridQuery<
      AttendanceRequestFilterField,
      AttendanceRequestSortField
    > = {},
    init?: RequestInit,
  ) => {
    const { data: requests, total } = await getGrid<
      AttendanceRequest,
      AttendanceRequestFilterField,
      AttendanceRequestSortField
    >(attendancePath(organizationSlug, scope, "requests"), query, init);

    return { requests, total };
  },
);

const attendanceHolidaySubstitutesPath = (
  organizationSlug: string,
  year: number,
  query: GridQuery<
    AttendanceHolidaySubstituteFilterField,
    AttendanceHolidaySubstituteSortField
  > = {},
) => {
  const params = getGridSearchParams(query);

  params.set("year", String(year));

  return `${attendancePath(organizationSlug, "org", "holiday-substitutes")}?${params.toString()}`;
};

export const isUpcomingOvertime = ({
  kind,
  startsAt,
  status,
}: Pick<AttendanceRequest, "kind" | "startsAt" | "status">) =>
  kind === "overtime" &&
  status === "approved" &&
  dayjs(startsAt).isAfter(dayjs());

export const isRevocationPending = (
  request: Pick<
    AttendanceRequest,
    "kind" | "revocationStatus" | "startsAt" | "status"
  >,
) => isUpcomingOvertime(request) && request.revocationStatus === "pending";

export const isUpcomingRelease = ({
  kind,
  openShiftStatus,
  status,
}: Pick<AttendanceRequest, "kind" | "openShiftStatus" | "status">) =>
  kind === "release" && status === "approved" && openShiftStatus === "open";

export const isSwapInvitation = ({
  isCounterpart,
  status,
}: Pick<AttendanceRequest, "isCounterpart" | "status">) =>
  isCounterpart && status === "counterpartPending";

export const getAttendanceHolidaySubstitutes = cache(
  async (
    organizationSlug: string,
    year: number,
    query: GridQuery<
      AttendanceHolidaySubstituteFilterField,
      AttendanceHolidaySubstituteSortField
    > = {},
    init?: RequestInit,
  ) => {
    const { data: substitutes, total } =
      await fetcher<AttendanceHolidaySubstitutePage>(
        attendanceHolidaySubstitutesPath(organizationSlug, year, query),
        init,
      );

    return { substitutes, total };
  },
);

export const getAttendanceLeaveTypes = cache(
  async (
    organizationSlug: string,
    query: GridQuery<
      AttendanceLeaveTypeFilterField,
      AttendanceLeaveTypeSortField
    > = {},
    init?: RequestInit,
  ) => {
    const { data: leaveTypes, total } = await getGrid<
      AttendanceLeaveType,
      AttendanceLeaveTypeFilterField,
      AttendanceLeaveTypeSortField
    >(attendancePath(organizationSlug, "org", "leave-types"), query, init);

    return { leaveTypes, total };
  },
);

export const getAttendanceEmployeeLeaves = cache(
  async (
    organizationSlug: string,
    query: GridQuery<
      AttendanceEmployeeLeaveFilterField,
      AttendanceEmployeeLeaveSortField
    > = {},
    init?: RequestInit,
  ) => {
    const { data: employeeLeaves, total } = await getGrid<
      AttendanceEmployeeLeave,
      AttendanceEmployeeLeaveFilterField,
      AttendanceEmployeeLeaveSortField
    >(attendancePath(organizationSlug, "org", "employee-leaves"), query, init);

    return { employeeLeaves, total };
  },
);

export const getAttendanceLeaveBalances = cache(
  async (
    organizationSlug: string,
    scope: AttendanceScope,
    query: GridQuery<
      AttendanceLeaveBalanceFilterField,
      AttendanceLeaveBalanceSortField
    > = {},
    init?: RequestInit,
  ) => {
    const { data: balances, total } = await getGrid<
      AttendanceLeaveBalance,
      AttendanceLeaveBalanceFilterField,
      AttendanceLeaveBalanceSortField
    >(attendancePath(organizationSlug, scope, "leave-balances"), query, init);

    return { balances, total };
  },
);

export const getAttendanceLeaveCases = cache(
  async (
    organizationSlug: string,
    scope: AttendanceScope,
    query: GridQuery<
      AttendanceLeaveCaseFilterField,
      AttendanceLeaveCaseSortField
    > = {},
    init?: RequestInit,
  ) => {
    const { data: leaveCases, total } = await getGrid<
      AttendanceLeaveCase,
      AttendanceLeaveCaseFilterField,
      AttendanceLeaveCaseSortField
    >(attendancePath(organizationSlug, scope, "leave-cases"), query, init);

    return { leaveCases, total };
  },
);

export const getAttendanceParentalChildren = cache(
  async (
    organizationSlug: string,
    scope: AttendanceScope,
    query: GridQuery<
      AttendanceParentalChildFilterField,
      AttendanceParentalChildSortField
    > = {},
    init?: RequestInit,
  ) => {
    const { data: parentalChildren, total } = await getGrid<
      AttendanceParentalChild,
      AttendanceParentalChildFilterField,
      AttendanceParentalChildSortField
    >(attendancePath(organizationSlug, scope, "children"), query, init);

    return { parentalChildren, total };
  },
);

export const getAttendanceParentalReturns = cache(
  async (
    organizationSlug: string,
    scope: AttendanceScope,
    query: GridQuery<
      AttendanceParentalReturnFilterField,
      AttendanceParentalReturnSortField
    > = {},
    init?: RequestInit,
  ) => {
    const { data: parentalReturns, total } = await getGrid<
      AttendanceParentalReturn,
      AttendanceParentalReturnFilterField,
      AttendanceParentalReturnSortField
    >(attendancePath(organizationSlug, scope, "return-requests"), query, init);

    return { parentalReturns, total };
  },
);

export const getMonthlyStatementsQuery = (email: string, month: string) =>
  new URLSearchParams({
    filterField: "month",
    filterOperator: "is",
    filterValue: month,
    limit: "100",
    quickFilterValue: email,
  }).toString();

export const payrollPath = (
  organizationSlug: string,
  scope: AttendanceScope,
  resource: string,
) =>
  `/api/organizations/${organizationSlug}/payroll/${scope === "me" ? "me/" : ""}${resource}`;

export const PAYROLL_RULE_SETS_PATH = "/api/payroll/rule-sets";

export const getPayrollRuleSets = cache((init?: RequestInit) =>
  fetcher<PayrollRuleSet[]>(PAYROLL_RULE_SETS_PATH, init),
);

export const getPayrollEarningTypes = cache(
  async (
    organizationSlug: string,
    query: GridQuery<
      PayrollEarningTypeFilterField,
      PayrollEarningTypeSortField
    > = {},
    init?: RequestInit,
  ) => {
    const { data: earningTypes, total } = await getGrid<
      PayrollEarningType,
      PayrollEarningTypeFilterField,
      PayrollEarningTypeSortField
    >(payrollPath(organizationSlug, "org", "earning-types"), query, init);

    return { earningTypes, total };
  },
);

export const getPayrollStatements = cache(
  async (
    organizationSlug: string,
    scope: AttendanceScope,
    query: GridQuery<
      PayrollStatementFilterField,
      PayrollStatementSortField
    > = {},
    init?: RequestInit,
  ) => {
    const { data: statements, total } = await getGrid<
      PayrollStatementListItem,
      PayrollStatementFilterField,
      PayrollStatementSortField
    >(payrollPath(organizationSlug, scope, "statements"), query, init);

    return { statements, total };
  },
);

export const getPayrollWithholdingSummary = cache(
  (organizationSlug: string, year: number, init?: RequestInit) =>
    fetcher<PayrollWithholdingSummary>(
      `${payrollPath(organizationSlug, "org", "withholding-certificates")}?${new URLSearchParams({ year: String(year) })}`,
      init,
    ),
);

export const getAttendanceAnnualLeaveNotices = cache(
  async (
    organizationSlug: string,
    scope: AttendanceScope,
    query: GridQuery<
      AttendanceAnnualLeaveNoticeFilterField,
      AttendanceAnnualLeaveNoticeSortField
    > = {},
    init?: RequestInit,
  ) => {
    const { data: notices, total } = await getGrid<
      AttendanceAnnualLeaveNotice,
      AttendanceAnnualLeaveNoticeFilterField,
      AttendanceAnnualLeaveNoticeSortField
    >(
      attendancePath(organizationSlug, scope, "annual-leave-notices"),
      query,
      init,
    );

    return { notices, total };
  },
);

export const getMyWithholdingCertificates = cache(
  (organizationSlug: string, init?: RequestInit) =>
    fetcher<MyWithholdingCertificate[]>(
      payrollPath(organizationSlug, "me", "withholding-certificates"),
      init,
    ),
);

export const getPayrollTerms = cache(
  (organizationSlug: string, init?: RequestInit) =>
    fetcher<PayrollTerms[]>(
      payrollPath(organizationSlug, "org", "terms"),
      init,
    ),
);

type Formatter = ReturnType<typeof useFormatter>;

// Node 和瀏覽器的 ICU 在區間符號旁用的空白不同，先畫在伺服器的文字會和瀏覽器對不上
export const formatPeriod = (
  format: Formatter,
  startsAt: Date | string,
  endsAt: Date | string,
  style: "compact" | "date" | "dateTime" | "shift" | "time",
) =>
  format
    .dateTimeRange(new Date(startsAt), new Date(endsAt), style)
    .replace(/\s/g, " ");

export const formatScheduledShift = (
  format: Formatter,
  { endsAt, startsAt }: Pick<AttendanceShift, "endsAt" | "startsAt">,
) => formatPeriod(format, startsAt, endsAt, "shift");

export const formatCounterpartShift = (
  format: Formatter,
  {
    counterpartEndsAt,
    counterpartStartsAt,
  }: Pick<AttendanceRequest, "counterpartEndsAt" | "counterpartStartsAt">,
) =>
  counterpartStartsAt && counterpartEndsAt
    ? formatScheduledShift(format, {
        endsAt: counterpartEndsAt,
        startsAt: counterpartStartsAt,
      })
    : "";

export const formatShiftSwap = (
  tAttendance: ReturnType<typeof useTranslations<"attendance">>,
  format: Formatter,
  request: AttendanceRequest,
) =>
  request.kind === "swap"
    ? tAttendance(
        request.isCounterpart ? "swap.ownExchange" : "swap.exchange",
        {
          name: request.isCounterpart
            ? request.employeeName
            : (request.counterpartEmployeeName ?? ""),
          period: formatCounterpartShift(format, request),
        },
      )
    : null;

// 不是主管駁回時沒有審核意見，換成看得懂的原因
export const getReviewReason = (
  tAttendance: ReturnType<typeof useTranslations<"attendance">>,
  { kind, reviewReason, status }: AttendanceRequest,
) => {
  if (reviewReason || status !== "rejected") return reviewReason;
  if (kind === "swap") return tAttendance("swap.declined");
  if (kind === "claim") return tAttendance("openShifts.unavailable");

  return reviewReason;
};

export const formatClockedShift = (
  format: Formatter,
  {
    clockInAt,
    clockOutAt,
    startsAt,
  }: Pick<AttendanceShift, "clockInAt" | "clockOutAt" | "startsAt">,
) => {
  if (clockInAt == null) return "";

  const shiftDay = dayjs(startsAt).tz(STORE_TIMEZONE);
  const style = [clockInAt, clockOutAt].every(
    (value) =>
      value == null || dayjs(value).tz(STORE_TIMEZONE).isSame(shiftDay, "day"),
  )
    ? "time"
    : "dateTime";

  return clockOutAt == null
    ? `${format.dateTime(new Date(clockInAt), style)}–`
    : formatPeriod(format, clockInAt, clockOutAt, style);
};

// 育兒留職停薪和育兒假以子女區分，要先由主管核給額度才能請
export const isChildLeave = (
  kind: AttendanceLeaveType["statutoryKind"] | null | undefined,
) => kind === "parental" || kind === "childcare";

export const getStatutoryLeaveName = (
  tAttendance: ReturnType<typeof useTranslations<"attendance">>,
  leaveType: {
    name: string;
    statutoryKind: AttendanceLeaveType["statutoryKind"];
  },
) =>
  leaveType.statutoryKind === "custom"
    ? leaveType.name
    : tAttendance(`statutoryKind.names.${leaveType.statutoryKind}`);

export const formatLeaveDuration = (
  tAttendance: ReturnType<typeof useTranslations<"attendance">>,
  minutes: number,
  calendarLeave: boolean,
) => {
  if (calendarLeave)
    return tAttendance("duration.days", { days: minutes / 1440 });

  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;

  return remainder === 0
    ? tAttendance("duration.hours", { hours })
    : hours === 0
      ? tAttendance("duration.minutes", { minutes: remainder })
      : tAttendance("duration.hoursMinutes", { hours, minutes: remainder });
};

const moneyPattern = /^(\d{1,10})(?:\.(\d{1,2}))?$/;

export const isMoney = (value: number) => moneyPattern.test(String(value));

export const fromCents = (value: string | number) => Number(value) / 100;

const negateCents = (value: string) => (-BigInt(value)).toString();

interface PayrollField {
  getValue: (snapshot: PayrollStatement["snapshot"]) => string;
  label: string;
  name: string;
}

export const getPayrollFields = (
  tAttendance: ReturnType<typeof useTranslations<"attendance">>,
  format: Formatter,
  money: (value: string) => string,
): PayrollField[] => {
  const amountField = (
    name: string,
    label: string,
    getAmountCents: (
      snapshot: PayrollStatement["snapshot"],
    ) => string | undefined,
    getNames: (snapshot: PayrollStatement["snapshot"]) => string[] = () => [],
  ): PayrollField => ({
    getValue: (snapshot) => {
      const amountCents = getAmountCents(snapshot);
      if (amountCents == null) return "";

      const names = getNames(snapshot);

      return names.length
        ? tAttendance("namedAmount", {
            amount: money(amountCents),
            names: format.list(names, "enumeration"),
          })
        : money(amountCents);
    },
    label,
    name,
  });

  const overtimeHoursField: PayrollField = {
    getValue: ({ earnings }) => {
      const seconds = earnings.find(
        ({ code }) => code === "overtimePay",
      )?.seconds;

      return seconds == null
        ? ""
        : format.number(seconds / 3600, { maximumFractionDigits: 2 });
    },
    label: tAttendance("overtimeHours"),
    name: "overtimeHours",
  };

  return [
    {
      getValue: ({ terms }) =>
        `${tAttendance(`salaryType.options.${terms.salaryType}`)} ${money(terms.salaryCents)}`,
      label: tAttendance("agreedSalary"),
      name: "agreedSalary",
    },
    ...payrollEarningLineCodeValues.flatMap((code) => [
      ...(code === "overtimePay" ? [overtimeHoursField] : []),
      amountField(
        code,
        tAttendance(`payrollLine.options.${code}`),
        ({ earnings }) => {
          const lines = earnings.filter((line) => line.code === code);

          return lines.length
            ? lines
                .reduce(
                  (sum, line) => sum + BigInt(line.amountCents),
                  BigInt(0),
                )
                .toString()
            : undefined;
        },
        ({ earnings }) =>
          earnings.flatMap((line) =>
            line.code === code && line.name ? [line.name] : [],
          ),
      ),
    ]),
    amountField("gross", tAttendance("gross"), ({ grossCents }) => grossCents),
    ...payrollDeductionLineCodeValues.map((code) =>
      amountField(
        code,
        tAttendance(`payrollLine.options.${code}`),
        ({ deductions }) => {
          const amountCents = deductions.find(
            (line) => line.code === code,
          )?.amountCents;

          return amountCents && negateCents(amountCents);
        },
      ),
    ),
    amountField("deductions", tAttendance("deductions"), ({ deductionCents }) =>
      negateCents(deductionCents),
    ),
    amountField("net", tAttendance("net"), ({ netCents }) => netCents),
    amountField(
      "employerPension",
      tAttendance("employerPension"),
      ({ employerPensionCents }) => employerPensionCents,
    ),
    ...payrollEmployerCostCodeValues.map((code) =>
      amountField(
        `employerCost-${code}`,
        tAttendance(`employerCost.options.${code}`),
        ({ employerCosts }) =>
          employerCosts?.find((cost) => cost.code === code)?.amountCents,
      ),
    ),
  ];
};

export const getPayrollAmountColumns = (
  tAttendance: ReturnType<typeof useTranslations<"attendance">>,
  format: Formatter,
  money: (value: string) => string,
  renderEmptyableCell: GridColDef["renderCell"],
): GridColDef<PayrollStatement>[] =>
  getPayrollFields(tAttendance, format, money).map(
    ({ getValue, label, name }) => ({
      field: name,
      filterable: false,
      headerName: label,
      renderCell: renderEmptyableCell,
      sortable: false,
      ...(name === "overtimeHours" && {
        align: "right" as const,
        headerAlign: "right" as const,
      }),
      valueGetter: (_value, { snapshot }) => getValue(snapshot),
    }),
  );

export const toCents = (value: number) => {
  const match = moneyPattern.exec(String(value));

  if (!match) throw new Error("invalidAmount");

  return (
    BigInt(match[1]) * BigInt(100) +
    BigInt((match[2] ?? "").padEnd(2, "0"))
  ).toString();
};

export const getAttendanceNavPath = (pathname: string) =>
  ATTENDANCE_NAV_GROUPS.flatMap(({ children }) => children).find(
    ({ path, subpaths = [] }) =>
      [path, ...subpaths].some((item) => isPathWithin(pathname, item)),
  )?.path;
