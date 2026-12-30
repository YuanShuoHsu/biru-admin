"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useFormatter, useTranslations } from "next-intl";
import { closeSnackbar, enqueueSnackbar } from "notistack";
import { useCallback, useEffect, useMemo, useState } from "react";
import useSWR, { mutate as mutateCache } from "swr";

import AutoScheduleDialog from "./AutoScheduleDialog";
import CopyWeekDialog from "./CopyWeekDialog";
import DayKindDialog from "./DayKindDialog";
import OpenShiftDetails from "./OpenShiftDetails";
import PublishDraftsDialog from "./PublishDraftsDialog";
import Roster from "./Roster";
import StaffingDialog from "./StaffingDialog";

import BatchSkippedList from "../../../BatchSkippedList";
import EventsDialogContent from "../../../EventsDialogContent";
import ShiftDialog, { type ShiftChange } from "../../../ShiftDialog";
import WeekToolbar from "../../../WeekToolbar";

import ErrorAlert from "@/components/ErrorAlert";

import { STORE_TIMEZONE } from "@/constants/timezone";

import { attendanceReviewCountsKey } from "@/hooks/useAttendanceReviewCounts";
import { useCancelShift } from "@/hooks/useCancelShift";

import {
  Add,
  AutoAwesome,
  ContentCopy,
  DeleteSweep,
  Publish,
} from "@mui/icons-material";
import {
  Box,
  Button,
  DialogContentText,
  LinearProgress,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import {
  EventCalendar,
  eventCalendarClasses,
  type EventCalendarProps,
} from "@mui/x-scheduler/event-calendar";
import type {
  SchedulerEvent,
  SchedulerEventColor,
  SchedulerResource,
} from "@mui/x-scheduler/models";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  AttendanceBatchResult,
  AttendanceCalendarDayKinds,
  AttendanceEmployeeSummary,
  AttendanceGeneratedDrafts,
  AttendanceRequest,
  AttendanceCopyWeekResult,
  AttendanceOpenShift,
  AttendanceOtherStoreShift,
  AttendanceShift,
  AttendanceShiftDraft,
  AttendanceShiftType,
  AttendanceStaffingDay,
  AttendanceStaffingForecast,
  AttendanceTeam,
} from "@/types/attendance";
import type { Organization } from "@/types/organizations";

import {
  ATTENDANCE_AGENDA_DAYS,
  ATTENDANCE_CALENDAR_VIEWS,
  attendanceCalendarPath,
  attendanceCalendarRange,
  attendanceOpenShiftsPath,
  attendanceOtherStoreShiftsPath,
  attendancePath,
  attendanceShiftDraftsPath,
  attendanceStaffingForecastPath,
  formatScheduledShift,
  getStatutoryLeaveName,
  type AttendanceCalendarView,
  type AttendanceScheduleView,
} from "@/utils/attendance";
import { fetcher } from "@/utils/fetcher";
import { getDaySchedules, toTimeDayjs } from "@/utils/openingHours";
import { getErrorMessage } from "@/utils/errors";
import { scheduledHours } from "@/utils/scheduledHours";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

const ToolbarStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

const DRAFT_CLASS_NAME = "attendance-shift-draft";
const OPEN_SHIFT_CLASS_NAME = "attendance-open-shift";
const OTHER_STORE_SHIFT_CLASS_NAME = "attendance-other-store-shift";

const CalendarBox = styled(Box, {
  shouldForwardProp: (prop) => prop !== "breakPatterns",
})<{ breakPatterns: [number, number][][] }>(({ breakPatterns, theme }) => {
  const breakColor = `rgba(${theme.vars.palette.background.paperChannel} / 0.6)`;

  return {
    height: 720,
    [`& .${DRAFT_CLASS_NAME}`]: {
      opacity: 0.6,
      outline: `1px dashed ${theme.vars.palette.text.primary}`,
      outlineOffset: -1,
    },
    [`& .${OPEN_SHIFT_CLASS_NAME}`]: {
      outline: `1px dashed ${theme.vars.palette.error.main}`,
      outlineOffset: -1,
    },
    [`& .${OTHER_STORE_SHIFT_CLASS_NAME}`]: {
      outline: `1px dotted ${theme.vars.palette.text.secondary}`,
      outlineOffset: -1,
    },
    ...Object.fromEntries(
      breakPatterns.map((ranges, index) => [
        `& .${eventCalendarClasses.timeGridEvent}.${breakClassName(index)}`,
        {
          backgroundImage: `linear-gradient(to bottom, ${ranges
            .flatMap(([from, to]) => [
              `transparent ${from}%`,
              `${breakColor} ${from}%`,
              `${breakColor} ${to}%`,
              `transparent ${to}%`,
            ])
            .join(", ")})`,
        },
      ]),
    ),
  };
});

const EMPLOYEE_COLORS: SchedulerEventColor[] = [
  "teal",
  "indigo",
  "orange",
  "purple",
  "green",
  "pink",
  "blue",
  "amber",
  "lime",
];

const BATCH_SIZE = 100;

const breakClassName = (index: number) => `attendance-shift-breaks-${index}`;

const storeDate = (value: string | Date) =>
  dayjs(value).tz(STORE_TIMEZONE).format("YYYY-MM-DD");

interface CalendarProps {
  canCreate: boolean;
  canReadLeaves: boolean;
  canUpdate: boolean;
  employees: AttendanceEmployeeSummary[];
  organization: Organization;
  shiftTypes: AttendanceShiftType[];
  teams: AttendanceTeam[];
  date: string;
  view: AttendanceScheduleView;
}

const Calendar = ({
  canCreate,
  canReadLeaves,
  canUpdate,
  date: initialDate,
  employees,
  organization: { openingHours = "", slug: organizationSlug },
  shiftTypes,
  teams,
  view: initialView,
}: CalendarProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const tAttendance = useTranslations("attendance");
  const tCommon = useTranslations("common");

  const [date, setDate] = useState(initialDate);

  const [view, setView] = useState(initialView);

  const isWeek = view === "roster" || view === "week";

  // https://nextjs.org/docs/app/getting-started/linking-and-navigating#native-history-api
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);

    params.set("date", date);
    params.set("view", view);

    window.history.replaceState(null, "", `?${params.toString()}`);
  }, [date, view]);

  const range = useMemo(
    () => attendanceCalendarRange(view, date),
    [date, view],
  );

  const from = range.from.toISOString();
  const to = range.to.toISOString();

  const isServerRange = useMemo(() => {
    const serverRange = attendanceCalendarRange(initialView, initialDate);

    return (
      from === serverRange.from.toISOString() &&
      to === serverRange.to.toISOString()
    );
  }, [from, initialDate, initialView, to]);

  // https://swr.vercel.app/docs/advanced/understanding#return-previous-data-for-better-ux
  const {
    data: shifts = [],
    error: shiftsError,
    isLoading: shiftsLoading,
    mutate: mutateShifts,
  } = useSWR(
    attendanceCalendarPath(organizationSlug, "shifts", from, to),
    (url: string) => fetcher<AttendanceShift[]>(url),
    {
      keepPreviousData: true,
      onSuccess: () => mutateCache(attendanceReviewCountsKey(organizationSlug)),
    },
  );

  const {
    data: { dayKinds, holidays, pendingSubstitutes } = {
      dayKinds: [],
      holidays: [],
      pendingSubstitutes: [],
    },
    error: dayKindsError,
    isLoading: dayKindsLoading,
    mutate: mutateDayKinds,
  } = useSWR(
    attendanceCalendarPath(organizationSlug, "day-kinds", from, to),
    (url: string) => fetcher<AttendanceCalendarDayKinds>(url),
    { keepPreviousData: true },
  );

  const {
    data: drafts = [],
    error: draftsError,
    isLoading: draftsLoading,
    mutate: mutateDrafts,
  } = useSWR(
    attendanceShiftDraftsPath(organizationSlug, from, to),
    (url: string) => fetcher<AttendanceShiftDraft[]>(url),
    { keepPreviousData: true },
  );

  const {
    data: openShifts = [],
    error: openShiftsError,
    isLoading: openShiftsLoading,
    mutate: mutateOpenShifts,
  } = useSWR(
    attendanceOpenShiftsPath(organizationSlug, from, to),
    (url: string) => fetcher<AttendanceOpenShift[]>(url),
    { keepPreviousData: true },
  );

  const {
    data: otherStoreShifts = [],
    error: otherStoreShiftsError,
    isLoading: otherStoreShiftsLoading,
    mutate: mutateOtherStoreShifts,
  } = useSWR(
    attendanceOtherStoreShiftsPath(organizationSlug, from, to),
    (url: string) => fetcher<AttendanceOtherStoreShift[]>(url),
    { keepPreviousData: true },
  );

  const { data: staffing, mutate: mutateStaffing } = useSWR(
    view === "roster"
      ? attendanceStaffingForecastPath(
          organizationSlug,
          range.from.format("YYYY-MM-DD"),
        )
      : null,
    (url: string) => fetcher<AttendanceStaffingForecast>(url),
  );

  const mutate = useCallback(() => {
    mutateDayKinds();
    mutateDrafts();
    mutateOpenShifts();
    mutateShifts();
    mutateStaffing();
  }, [
    mutateDayKinds,
    mutateDrafts,
    mutateOpenShifts,
    mutateShifts,
    mutateStaffing,
  ]);

  const {
    data: leaves = [],
    error: leavesError,
    isLoading: leavesLoading,
    mutate: mutateLeaves,
  } = useSWR(
    canReadLeaves
      ? attendanceCalendarPath(organizationSlug, "leaves", from, to)
      : null,
    (url: string) => fetcher<AttendanceRequest[]>(url),
    { keepPreviousData: true },
  );

  const employeeLabels = useMemo(() => {
    const duplicateNames = new Set(
      employees
        .map(({ name }) => name)
        .filter((name, index, names) => names.indexOf(name) !== index),
    );

    return new Map(
      employees.map(({ email, id, name }) => [
        id,
        duplicateNames.has(name)
          ? tAttendance("schedule.employeeWithEmail", { email, name })
          : name,
      ]),
    );
  }, [employees, tAttendance]);

  const employeeLabel = useCallback(
    (employeeId: string, name: string) =>
      employeeLabels.get(employeeId) ?? name,
    [employeeLabels],
  );

  const resources = useMemo<SchedulerResource[]>(
    () =>
      employees.map(({ id, name }, index) => {
        const hours = shifts
          .filter(({ employeeId }) => employeeId === id)
          .reduce(
            (total, shift) =>
              total +
              scheduledHours(shift, range.from.valueOf(), range.to.valueOf()),
            0,
          );

        return {
          eventColor: EMPLOYEE_COLORS[index % EMPLOYEE_COLORS.length],
          id,
          title: `${employeeLabel(id, name)}${tCommon("middleDot")}${tAttendance(
            "schedule.scheduledHours",
            {
              hours: format.number(hours, { maximumFractionDigits: 2 }),
            },
          )}`,
        };
      }),
    [employeeLabel, employees, format, range, shifts, tAttendance, tCommon],
  );

  const breaks = useMemo(() => {
    const patterns = new Map<string, [number, number][]>();
    const classNames = new Map<string, string>();

    for (const shift of shifts) {
      if (!shift.breaks.length) continue;

      const start = dayjs(shift.startsAt);
      const duration = dayjs(shift.endsAt).diff(start);
      const ranges = shift.breaks.map(
        ({ endsAt, startsAt }) =>
          [
            (dayjs(startsAt).diff(start) / duration) * 100,
            (dayjs(endsAt).diff(start) / duration) * 100,
          ] satisfies [number, number],
      );
      const key = ranges.join();

      if (!patterns.has(key)) patterns.set(key, ranges);

      classNames.set(
        shift.id,
        breakClassName([...patterns.keys()].indexOf(key)),
      );
    }

    return { classNames, patterns: [...patterns.values()] };
  }, [shifts]);

  const events = useMemo<SchedulerEvent[]>(
    () => [
      ...holidays.map(({ date, name }) => {
        const day = dayjs.tz(date, STORE_TIMEZONE).toISOString();

        return {
          allDay: true,
          color: "grey" as const,
          end: day,
          id: `holiday-${date}`,
          readOnly: true,
          start: day,
          title: name,
        };
      }),
      ...dayKinds.map(
        ({ date, dayKind, employeeId, employeeName, holidayName }) => {
          const day = dayjs.tz(date, STORE_TIMEZONE).toISOString();

          return {
            allDay: true,
            color: "grey" as const,
            end: day,
            id: `${dayKind}-${employeeId}-${date}`,
            readOnly: true,
            resource: employeeId,
            start: day,
            title: `${employeeLabel(employeeId, employeeName)}${tCommon("middleDot")}${holidayName ?? tAttendance(`dayKind.options.${dayKind}`)}`,
          };
        },
      ),
      ...pendingSubstitutes.map(
        ({ date, employeeId, employeeName, holidayName }) => {
          const day = dayjs.tz(date, STORE_TIMEZONE).toISOString();

          return {
            allDay: true,
            color: "grey" as const,
            end: day,
            id: `pending-substitute-${employeeId}-${date}`,
            readOnly: true,
            resource: employeeId,
            start: day,
            title: tAttendance("schedule.pendingSubstitute", {
              holiday: holidayName,
              name: employeeLabel(employeeId, employeeName),
            }),
          };
        },
      ),
      ...leaves.map((leave) => ({
        allDay: leave.calendarLeave,
        color: "red" as const,
        // 請假區間不含結束時刻，全天事件的 end 卻含當天，不減會多佔一天
        end: leave.calendarLeave
          ? dayjs(leave.endsAt).subtract(1, "ms").toISOString()
          : leave.endsAt,
        id: leave.id,
        readOnly: true,
        resource: leave.employeeId,
        start: leave.startsAt,
        title: `${employeeLabel(leave.employeeId, leave.employeeName)}${tCommon("middleDot")}${getStatutoryLeaveName(
          tAttendance,
          {
            name: leave.leaveTypeName ?? "",
            statutoryKind: leave.leaveTypeStatutoryKind ?? "custom",
          },
        )}`,
      })),
      ...shifts
        .filter(({ status }) => status !== "cancelled")
        .map((shift) => ({
          ...(shift.dayKind !== "workday" && { color: "grey" as const }),
          className: breaks.classNames.get(shift.id),
          end: shift.endsAt,
          id: shift.id,
          readOnly: !canUpdate || shift.state !== "scheduled",
          resource: shift.employeeId,
          start: shift.startsAt,
          title: shift.teamName
            ? `${employeeLabel(shift.employeeId, shift.employeeName)}${tCommon("middleDot")}${shift.teamName}`
            : employeeLabel(shift.employeeId, shift.employeeName),
        })),
      ...drafts.map((draft) => ({
        ...(draft.dayKind &&
          draft.dayKind !== "workday" && { color: "grey" as const }),
        ...(!draft.employeeId && { color: "red" as const }),
        className: DRAFT_CLASS_NAME,
        end: draft.endsAt,
        id: draft.id,
        readOnly: !canUpdate,
        resource: draft.employeeId ?? undefined,
        start: draft.startsAt,
        title: [
          tAttendance("shiftDrafts.label"),
          draft.employeeId && draft.employeeName
            ? employeeLabel(draft.employeeId, draft.employeeName)
            : tAttendance("shiftDrafts.shortStaffed"),
          ...(draft.teamName ? [draft.teamName] : []),
        ].join(tCommon("middleDot")),
      })),
      ...otherStoreShifts.map(
        ({
          employeeId,
          employeeName,
          endsAt,
          id,
          organizationName,
          startsAt,
        }) => ({
          className: OTHER_STORE_SHIFT_CLASS_NAME,
          color: "grey" as const,
          end: endsAt,
          id,
          readOnly: true,
          resource: employeeId,
          start: startsAt,
          title: [
            employeeLabel(employeeId, employeeName),
            organizationName,
          ].join(tCommon("middleDot")),
        }),
      ),
      ...openShifts.map(({ claims, endsAt, id, startsAt, teamName }) => ({
        className: OPEN_SHIFT_CLASS_NAME,
        color: "red" as const,
        end: endsAt,
        id,
        readOnly: true,
        start: startsAt,
        title: [
          tAttendance("openShifts.label"),
          ...(teamName ? [teamName] : []),
          tAttendance("openShifts.claims", { count: claims }),
        ].join(tCommon("middleDot")),
      })),
    ],
    [
      breaks,
      canUpdate,
      dayKinds,
      drafts,
      employeeLabel,
      holidays,
      leaves,
      openShifts,
      otherStoreShifts,
      pendingSubstitutes,
      shifts,
      tAttendance,
      tCommon,
    ],
  );

  const localeText = useMemo<EventCalendarProps<object, object>["localeText"]>(
    () => ({
      allDay: tAttendance("schedule.allDay"),
      amPm12h: tAttendance("schedule.preferences.amPm12h"),
      calendarContentAriaLabel: tAttendance("schedule.calendarContent"),
      closeSidePanel: tAttendance("schedule.closeSidePanel"),
      deleteEvent: tAttendance("cancelShift"),
      deleteEventButtonAriaLabel: tAttendance("cancelShift"),
      editEvent: tAttendance("shifts.actions.edit"),
      editEventButtonAriaLabel: tAttendance("shifts.actions.edit"),
      eventActionsToolbarAriaLabel: tAttendance("schedule.eventActions"),
      eventContextMenuAriaLabel: tAttendance("schedule.eventActions"),
      eventItemMultiDayLabel: (date) =>
        tAttendance("schedule.endsOn", { date }),
      hiddenEvents: (count) => tAttendance("schedule.moreEvents", { count }),
      hour24h: tAttendance("schedule.preferences.hour24h"),
      miniCalendarGoToNextMonth: tAttendance("schedule.nextMonth"),
      miniCalendarGoToPreviousMonth: tAttendance("schedule.previousMonth"),
      miniCalendarLabel: tAttendance("schedule.miniCalendar"),
      nextTimeSpan: (view) =>
        tAttendance("schedule.nextTimeSpan", {
          days: ATTENDANCE_AGENDA_DAYS,
          view,
        }),
      openMenu: tAttendance("schedule.openMenu"),
      openSidePanel: tAttendance("schedule.openSidePanel"),
      preferencesMenu: tAttendance("schedule.preferences.label"),
      previousTimeSpan: (view) =>
        tAttendance("schedule.previousTimeSpan", {
          days: ATTENDANCE_AGENDA_DAYS,
          view,
        }),
      resourceAriaLabel: (name) =>
        tAttendance("schedule.employeeLabel", { name }),
      resourcesLabel: tAttendance("employee"),
      showEventDetails: tAttendance("schedule.showDetails"),
      showWeekNumber: tAttendance("schedule.preferences.showWeekNumber"),
      showWeekends: tAttendance("schedule.preferences.showWeekends"),
      timeFormat: tAttendance("schedule.preferences.timeFormat"),
      today: tAttendance("schedule.today"),
      viewSpecificOptions: (view) =>
        tAttendance("schedule.preferences.viewOptions", { view }),
      weekAbbreviation: tAttendance("schedule.weekAbbreviation"),
      weekNumberAriaLabel: (weekNumber) =>
        tAttendance("schedule.weekNumber", { weekNumber }),
      ...Object.fromEntries(
        ATTENDANCE_CALENDAR_VIEWS.map((view) => [
          view,
          tAttendance(`schedule.views.${view}`),
        ]),
      ),
    }),
    [tAttendance],
  );

  const handleCreate = useCallback(
    ({
      date = dayjs().tz(STORE_TIMEZONE).add(1, "day").format("YYYY-MM-DD"),
      employeeId,
      startTime,
    }: {
      date?: string;
      employeeId?: string;
      startTime?: string;
    } = {}) =>
      setDialog({
        confirmText: tAttendance("save"),
        content: (
          <ShiftDialog
            date={date}
            startTime={startTime}
            employeeId={employeeId}
            employees={employees}
            mutate={mutate}
            openingHours={openingHours}
            organizationSlug={organizationSlug}
            recentShifts={shifts}
            shiftTypes={shiftTypes}
            teams={teams}
          />
        ),
        formId: "attendance-shift-form",
        open: true,
        title: tAttendance("shifts.actions.create"),
      }),
    [
      employees,
      mutate,
      openingHours,
      organizationSlug,
      setDialog,
      shiftTypes,
      shifts,
      tAttendance,
      teams,
    ],
  );

  const defaultCreateDate = () => {
    const tomorrow = dayjs().tz(STORE_TIMEZONE).startOf("day").add(1, "day");
    const inRange =
      !tomorrow.isBefore(range.from) && tomorrow.isBefore(range.to);

    return (inRange ? tomorrow : range.from).format("YYYY-MM-DD");
  };

  const handleCopied = useCallback(
    ({ created, skipped }: AttendanceCopyWeekResult) => {
      mutate();

      enqueueSnackbar(
        tAttendance("copyWeek.result", {
          created: created.length,
          skipped: skipped.length,
        }),
        {
          action: (key) => (
            <Button
              color="inherit"
              onClick={async () => {
                closeSnackbar(key);

                const ids = created.flatMap(({ id }) => id ?? []);
                const notCancelled: AttendanceBatchResult["skipped"] = [];

                try {
                  for (let i = 0; i < ids.length; i += BATCH_SIZE)
                    notCancelled.push(
                      ...(
                        await fetcher<AttendanceBatchResult>(
                          attendancePath(
                            organizationSlug,
                            "org",
                            "shifts/cancel",
                          ),
                          {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              ids: ids.slice(i, i + BATCH_SIZE),
                            }),
                          },
                        )
                      ).skipped,
                    );
                } catch (error) {
                  enqueueSnackbar(getErrorMessage(error), {
                    variant: "error",
                  });
                }

                mutate();

                if (notCancelled.length)
                  setDialog({
                    confirmLoading: false,
                    content: (
                      <BatchSkippedList
                        labels={Object.fromEntries(
                          created.map(
                            ({
                              employeeId,
                              employeeName,
                              endsAt,
                              id,
                              startsAt,
                            }) => [
                              id,
                              `${employeeLabel(employeeId, employeeName)}${tCommon("middleDot")}${format.dateTime(
                                new Date(startsAt),
                                "shift",
                                { timeZone: STORE_TIMEZONE },
                              )} – ${format.dateTime(new Date(endsAt), "time", {
                                timeZone: STORE_TIMEZONE,
                              })}`,
                            ],
                          ),
                        )}
                        skipped={notCancelled}
                      />
                    ),
                    formId: undefined,
                    open: true,
                    showConfirm: false,
                    title: tAttendance("batch.skipped", {
                      count: notCancelled.length,
                    }),
                  });
              }}
              size="small"
            >
              {tAttendance("schedule.undo")}
            </Button>
          ),
          variant: "success",
        },
      );
    },
    [
      employeeLabel,
      format,
      mutate,
      organizationSlug,
      setDialog,
      tAttendance,
      tCommon,
    ],
  );

  const handleCopyWeek = useCallback(
    () =>
      setDialog({
        confirmText: tAttendance("copyWeek.confirm"),
        content: (
          <CopyWeekDialog
            employeeLabel={employeeLabel}
            from={range.from.format("YYYY-MM-DD")}
            onCopied={handleCopied}
            organizationSlug={organizationSlug}
          />
        ),
        formId: "attendance-copy-week-form",
        open: true,
        title: tAttendance("schedule.copyWeek"),
      }),
    [
      employeeLabel,
      handleCopied,
      organizationSlug,
      range,
      setDialog,
      tAttendance,
    ],
  );

  const handleGenerated = useCallback(
    ({ created, shortStaffed }: AttendanceGeneratedDrafts) => {
      mutateDrafts();

      const ids = [...created, ...shortStaffed].flatMap(({ id }) => id ?? []);

      enqueueSnackbar(
        tAttendance("autoSchedule.result", {
          created: created.length,
          shortStaffed: shortStaffed.length,
        }),
        {
          action:
            !!ids.length &&
            ((key) => (
              <Button
                color="inherit"
                onClick={async () => {
                  closeSnackbar(key);

                  try {
                    await fetcher(
                      attendancePath(organizationSlug, "org", "shift-drafts"),
                      {
                        method: "DELETE",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ ids }),
                      },
                    );
                  } catch (error) {
                    enqueueSnackbar(getErrorMessage(error), {
                      variant: "error",
                    });
                  }

                  mutateDrafts();
                }}
                size="small"
              >
                {tAttendance("schedule.undo")}
              </Button>
            )),
          variant: "success",
        },
      );
    },
    [mutateDrafts, organizationSlug, tAttendance],
  );

  const handleAutoSchedule = useCallback(
    () =>
      setDialog({
        confirmText: tAttendance("autoSchedule.confirm"),
        content: (
          <AutoScheduleDialog
            employeeLabel={employeeLabel}
            onGenerated={handleGenerated}
            organizationSlug={organizationSlug}
            week={range.from.format("YYYY-MM-DD")}
          />
        ),
        formId: "attendance-auto-schedule-form",
        open: true,
        title: tAttendance("autoSchedule.label"),
      }),
    [
      employeeLabel,
      handleGenerated,
      organizationSlug,
      range,
      setDialog,
      tAttendance,
    ],
  );

  const saveShift = useCallback(
    async (id: string, change: ShiftChange) => {
      await mutateShifts(
        async () => {
          await fetcher(
            `${attendancePath(organizationSlug, "org", "shifts")}/${id}`,
            {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(change),
            },
          );

          return undefined;
        },
        {
          optimisticData: (current = shifts) =>
            current.map((item) =>
              item.id === id
                ? {
                    ...item,
                    ...change,
                    dayKind: item.dayKind,
                    employeeName:
                      employees.find(({ id }) => id === change.employeeId)
                        ?.name ?? item.employeeName,
                    ...(change.teamId !== undefined && {
                      teamName:
                        teams.find(({ id }) => id === change.teamId)?.name ??
                        null,
                    }),
                  }
                : item,
            ),
          populateCache: false,
          revalidate: true,
          rollbackOnError: true,
        },
      );

      mutateDayKinds();
    },
    [employees, mutateDayKinds, mutateShifts, organizationSlug, shifts, teams],
  );

  const updateShift = useCallback(
    async (shift: AttendanceShift, change: ShiftChange) => {
      const original: ShiftChange = {
        employeeId: shift.employeeId,
        endsAt: shift.endsAt,
        startsAt: shift.startsAt,
        teamId: shift.teamId ?? null,
        ...(employees.find(({ id }) => id === shift.employeeId)
          ?.regularLeaveWeekday == null && {
          dayKind: shift.dayKind === "holiday" ? "workday" : shift.dayKind,
        }),
      };

      try {
        await saveShift(shift.id, change);

        enqueueSnackbar(
          tAttendance("schedule.shiftUpdated", { name: shift.employeeName }),
          {
            action: (key) => (
              <Button
                color="inherit"
                onClick={async () => {
                  closeSnackbar(key);

                  try {
                    await saveShift(shift.id, original);
                  } catch (error) {
                    enqueueSnackbar(getErrorMessage(error), {
                      variant: "error",
                    });
                  }
                }}
                size="small"
              >
                {tAttendance("schedule.undo")}
              </Button>
            ),
            variant: "success",
          },
        );

        return true;
      } catch (error) {
        enqueueSnackbar(getErrorMessage(error), {
          variant: "error",
        });

        return false;
      }
    },
    [employees, saveShift, tAttendance],
  );

  const cancelShift = useCancelShift(organizationSlug, mutate);

  const handleOpenShift = useCallback(
    (shift: AttendanceShift) => {
      if (canUpdate && shift.state === "scheduled") {
        setDialog({
          confirmText: tAttendance("save"),
          content: (
            <ShiftDialog
              employees={employees}
              mutate={mutate}
              onCancelShift={cancelShift}
              onUpdateShift={updateShift}
              openingHours={openingHours}
              organizationSlug={organizationSlug}
              recentShifts={shifts}
              shift={shift}
              shiftTypes={shiftTypes}
              teams={teams}
            />
          ),
          formId: "attendance-shift-form",
          open: true,
          title: tAttendance("shifts.actions.edit"),
        });
        return;
      }

      setDialog({
        content: <EventsDialogContent shift={shift} />,
        open: true,
        showConfirm: false,
        title: tAttendance("events"),
      });
    },
    [
      canUpdate,
      cancelShift,
      employees,
      mutate,
      openingHours,
      organizationSlug,
      setDialog,
      shiftTypes,
      shifts,
      tAttendance,
      teams,
      updateShift,
    ],
  );

  const updateDraft = useCallback(
    async (
      draft: AttendanceShiftDraft,
      change: Omit<ShiftChange, "employeeId"> & { employeeId?: string },
    ) => {
      try {
        await mutateDrafts(
          async () => {
            await fetcher(
              `${attendancePath(organizationSlug, "org", "shift-drafts")}/${draft.id}`,
              {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(change),
              },
            );

            return undefined;
          },
          {
            optimisticData: (current = drafts) =>
              current.map((item) =>
                item.id === draft.id
                  ? {
                      ...item,
                      endsAt: change.endsAt,
                      startsAt: change.startsAt,
                    }
                  : item,
              ),
            populateCache: false,
            revalidate: true,
            rollbackOnError: true,
          },
        );
      } catch (error) {
        enqueueSnackbar(getErrorMessage(error), { variant: "error" });
      }
    },
    [drafts, mutateDrafts, organizationSlug],
  );

  const deleteDraft = useCallback(
    async (draft: AttendanceShiftDraft) => {
      const path = attendancePath(organizationSlug, "org", "shift-drafts");

      try {
        await fetcher(path, {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids: [draft.id] }),
        });

        enqueueSnackbar(
          draft.employeeName
            ? tAttendance("shiftDrafts.deleted", { name: draft.employeeName })
            : tAttendance("shiftDrafts.shortStaffedDeleted"),
          {
            action:
              draft.employeeId &&
              ((key) => (
                <Button
                  color="inherit"
                  onClick={async () => {
                    closeSnackbar(key);

                    try {
                      await fetcher(path, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          shifts: [
                            {
                              dayKind: draft.dayKind ?? undefined,
                              employeeId: draft.employeeId,
                              endsAt: draft.endsAt,
                              startsAt: draft.startsAt,
                              teamId: draft.teamId,
                            },
                          ],
                        }),
                      });
                    } catch (error) {
                      enqueueSnackbar(getErrorMessage(error), {
                        variant: "error",
                      });
                    }

                    mutateDrafts();
                  }}
                  size="small"
                >
                  {tAttendance("schedule.undo")}
                </Button>
              )),
            variant: "success",
          },
        );
      } catch (error) {
        enqueueSnackbar(getErrorMessage(error), { variant: "error" });
      }

      mutateDrafts();
    },
    [mutateDrafts, organizationSlug, tAttendance],
  );

  const handleOpenDraft = useCallback(
    (draft: AttendanceShiftDraft) =>
      setDialog({
        confirmText: tAttendance("save"),
        content: (
          <ShiftDialog
            draft={draft}
            employees={employees}
            mutate={mutateDrafts}
            onDeleteDraft={deleteDraft}
            openingHours={openingHours}
            organizationSlug={organizationSlug}
            recentShifts={shifts}
            shiftTypes={shiftTypes}
            teams={teams}
          />
        ),
        formId: "attendance-shift-form",
        open: true,
        title: tAttendance("shiftDrafts.edit"),
      }),
    [
      deleteDraft,
      employees,
      mutateDrafts,
      openingHours,
      organizationSlug,
      setDialog,
      shiftTypes,
      shifts,
      tAttendance,
      teams,
    ],
  );

  const handleOpenOpenShift = useCallback(
    (openShift: AttendanceOpenShift) =>
      setDialog({
        confirmText: tAttendance("openShifts.close"),
        content: (
          <OpenShiftDetails canClose={canUpdate} openShift={openShift} />
        ),
        onConfirm: async () => {
          try {
            await fetcher(
              attendancePath(
                organizationSlug,
                "org",
                `open-shifts/${openShift.id}/close`,
              ),
              { method: "PATCH" },
            );

            enqueueSnackbar(
              tAttendance("openShifts.closeSuccess", {
                period: formatScheduledShift(format, openShift),
              }),
              { variant: "success" },
            );
          } catch (error) {
            enqueueSnackbar(getErrorMessage(error), { variant: "error" });
          }

          mutate();
        },
        open: true,
        showConfirm: canUpdate,
        title: tAttendance("openShifts.label"),
      }),
    [canUpdate, format, mutate, organizationSlug, setDialog, tAttendance],
  );

  const handlePublishDrafts = useCallback(
    () =>
      setDialog({
        confirmText: tAttendance("shiftDrafts.publish"),
        content: (
          <PublishDraftsDialog
            drafts={drafts}
            onPublished={mutate}
            organizationSlug={organizationSlug}
          />
        ),
        formId: "attendance-publish-drafts-form",
        open: true,
        title: tAttendance("shiftDrafts.publish"),
      }),
    [drafts, mutate, organizationSlug, setDialog, tAttendance],
  );

  const handleClearDrafts = useCallback(
    () =>
      setDialog({
        cancelText: tAttendance("shiftDrafts.keep"),
        confirmText: tAttendance("shiftDrafts.clear"),
        content: (
          <DialogContentText>
            {tAttendance("shiftDrafts.clearConfirm", { count: drafts.length })}
          </DialogContentText>
        ),
        onConfirm: async () => {
          const ids = drafts.map(({ id }) => id);

          try {
            for (let i = 0; i < ids.length; i += BATCH_SIZE)
              await fetcher(
                attendancePath(organizationSlug, "org", "shift-drafts"),
                {
                  method: "DELETE",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ ids: ids.slice(i, i + BATCH_SIZE) }),
                },
              );

            enqueueSnackbar(
              tAttendance("shiftDrafts.cleared", { count: ids.length }),
              { variant: "success" },
            );
          } catch (error) {
            enqueueSnackbar(getErrorMessage(error), { variant: "error" });
          }

          mutateDrafts();
        },
        open: true,
        title: tAttendance("shiftDrafts.clear"),
      }),
    [drafts, mutateDrafts, organizationSlug, setDialog, tAttendance],
  );

  const handleOpenStaffing = useCallback(
    ({ date, hours }: AttendanceStaffingDay) =>
      setDialog({
        content: <StaffingDialog hours={hours} />,
        maxWidth: "md",
        open: true,
        showConfirm: false,
        title: tAttendance("staffing.title", {
          date: format.dateTime(
            dayjs.tz(date, STORE_TIMEZONE).toDate(),
            "monthDay",
            { timeZone: STORE_TIMEZONE, weekday: "short" },
          ),
        }),
      }),
    [format, setDialog, tAttendance],
  );

  const handleEventEditingStart = useCallback<
    NonNullable<EventCalendarProps<object, object>["onEventEditingStart"]>
  >(
    (_, eventDetails) => {
      eventDetails.cancel();

      if (eventDetails.reason === "creation") {
        const { allDay, displayTimezone, resource } = eventDetails.occurrence;
        const start = dayjs(displayTimezone.start.value).tz(STORE_TIMEZONE);

        handleCreate({
          date: start.format("YYYY-MM-DD"),
          employeeId: typeof resource === "string" ? resource : undefined,
          startTime: allDay ? undefined : start.format("HH:mm"),
        });
        return;
      }

      const shift = shifts.find(({ id }) => id === eventDetails.occurrence.id);

      if (shift) {
        handleOpenShift(shift);
        return;
      }

      const draft = drafts.find(({ id }) => id === eventDetails.occurrence.id);

      if (draft) {
        if (canUpdate) handleOpenDraft(draft);
        return;
      }

      const openShift = openShifts.find(
        ({ id }) => id === eventDetails.occurrence.id,
      );

      if (openShift) handleOpenOpenShift(openShift);
    },
    [
      canUpdate,
      drafts,
      handleCreate,
      handleOpenDraft,
      handleOpenOpenShift,
      handleOpenShift,
      openShifts,
      shifts,
    ],
  );

  const handleEventsChange = useCallback(
    (value: SchedulerEvent[]) => {
      // 平板工具列和右鍵選單的刪除，只會把班次從清單拿掉
      const ids = new Set(value.map(({ id }) => id));
      const deleted = shifts.find(
        ({ id, status }) => status !== "cancelled" && !ids.has(id),
      );
      if (deleted) {
        cancelShift(deleted);
        return;
      }

      const deletedDraft = drafts.find(({ id }) => !ids.has(id));
      if (deletedDraft) {
        deleteDraft(deletedDraft);
        return;
      }

      for (const event of value) {
        const draft = drafts.find(({ id }) => id === event.id);

        if (draft && !event.allDay) {
          const startsAt = dayjs(event.start);
          const endsAt = dayjs(event.end);

          if (!startsAt.isSame(draft.startsAt) || !endsAt.isSame(draft.endsAt))
            updateDraft(draft, {
              dayKind: draft.dayKind ?? undefined,
              employeeId: draft.employeeId ?? undefined,
              endsAt: endsAt.toISOString(),
              startsAt: startsAt.toISOString(),
            });

          continue;
        }

        const shift = shifts.find(({ id }) => id === event.id);

        if (!shift || event.allDay) continue;

        const startsAt = dayjs(event.start);
        const endsAt = dayjs(event.end);
        const offset = startsAt.diff(shift.startsAt);

        if (!offset && endsAt.isSame(shift.endsAt)) continue;

        const change: ShiftChange = {
          employeeId: shift.employeeId,
          endsAt: endsAt.toISOString(),
          startsAt: startsAt.toISOString(),
        };
        const date = storeDate(change.startsAt);

        if (
          employees.find(({ id }) => id === shift.employeeId)
            ?.regularLeaveWeekday !== null ||
          date === storeDate(shift.startsAt)
        ) {
          updateShift(shift, change);
          continue;
        }

        const sameDayKind = shifts.find(
          (item) =>
            item.id !== shift.id &&
            item.employeeId === shift.employeeId &&
            item.status !== "cancelled" &&
            storeDate(item.startsAt) === date,
        )?.dayKind;

        if (sameDayKind) {
          updateShift(shift, {
            ...change,
            dayKind: sameDayKind === "holiday" ? "workday" : sameDayKind,
          });
          continue;
        }

        if (shift.dayKind === "workday" || shift.dayKind === "holiday") {
          updateShift(shift, { ...change, dayKind: "workday" });
          continue;
        }

        setDialog({
          confirmText: tAttendance("save"),
          content: (
            <DayKindDialog
              defaultValue={shift.dayKind}
              onSubmit={async (dayKind) => {
                await updateShift(shift, { ...change, dayKind });
              }}
            />
          ),
          formId: "attendance-shift-day-kind-form",
          open: true,
          title: tAttendance("schedule.moveShift"),
        });
      }
    },
    [
      cancelShift,
      deleteDraft,
      drafts,
      employees,
      setDialog,
      shifts,
      tAttendance,
      updateDraft,
      updateShift,
    ],
  );

  const viewConfig = useMemo(() => {
    const openingHourValues = Array.from(
      { length: range.to.diff(range.from, "day") },
      (_, index) => getDaySchedules(openingHours, range.from.add(index, "day")),
    ).flatMap((schedules) =>
      schedules.flatMap(
        ({ startTime }) => toTimeDayjs(startTime)?.hour() ?? [],
      ),
    );
    const timeGrid = openingHourValues.length
      ? { initialScrollTime: Math.min(...openingHourValues) }
      : {};

    return { day: timeGrid, week: timeGrid };
  }, [openingHours, range]);

  const visibleDate = useMemo(
    () => dayjs.tz(date, STORE_TIMEZONE).toDate(),
    [date],
  );

  return (
    <>
      <ToolbarStack direction="row">
        <ToggleButtonGroup
          aria-label={tAttendance("schedule.mode.label")}
          exclusive
          onChange={(_, mode: "calendar" | "roster" | null) => {
            if (mode) setView(mode === "roster" ? "roster" : "week");
          }}
          size="small"
          value={view === "roster" ? "roster" : "calendar"}
        >
          {(["roster", "calendar"] as const).map((mode) => (
            <ToggleButton key={mode} value={mode}>
              {tAttendance(`schedule.mode.${mode}`)}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
        {view === "roster" && (
          <WeekToolbar date={date} onDateChange={setDate} />
        )}
      </ToolbarStack>
      {canCreate && (
        <ToolbarStack direction="row">
          <Button
            onClick={() => handleCreate({ date: defaultCreateDate() })}
            size="small"
            startIcon={<Add />}
            variant="contained"
          >
            {tAttendance("shifts.actions.create")}
          </Button>
          {isWeek && range.to.isAfter(dayjs()) && (
            <Button
              onClick={handleAutoSchedule}
              size="small"
              startIcon={<AutoAwesome />}
            >
              {tAttendance("autoSchedule.label")}
            </Button>
          )}
          {isWeek && (
            <Button
              onClick={handleCopyWeek}
              size="small"
              startIcon={<ContentCopy />}
            >
              {tAttendance("schedule.copyWeek")}
            </Button>
          )}
          {isWeek && !!drafts.length && (
            <Button
              onClick={handlePublishDrafts}
              size="small"
              startIcon={<Publish />}
              variant="outlined"
            >
              {tAttendance("shiftDrafts.publishCount", {
                count: drafts.length,
              })}
            </Button>
          )}
          {isWeek && canUpdate && !!drafts.length && (
            <Button
              color="error"
              onClick={handleClearDrafts}
              size="small"
              startIcon={<DeleteSweep />}
            >
              {tAttendance("shiftDrafts.clear")}
            </Button>
          )}
        </ToolbarStack>
      )}
      {!isServerRange &&
        (shiftsLoading ||
          draftsLoading ||
          openShiftsLoading ||
          otherStoreShiftsLoading ||
          dayKindsLoading ||
          leavesLoading) && <LinearProgress />}
      {(shiftsError ||
        draftsError ||
        openShiftsError ||
        otherStoreShiftsError ||
        dayKindsError ||
        leavesError) && (
        <ErrorAlert
          onRetry={() =>
            Promise.all([
              mutateDayKinds(),
              mutateDrafts(),
              mutateOpenShifts(),
              mutateOtherStoreShifts(),
              mutateShifts(),
              mutateLeaves(),
            ])
          }
        />
      )}
      {view === "roster" ? (
        <Roster
          canCreate={canCreate}
          dayKinds={dayKinds}
          drafts={drafts}
          employeeLabel={employeeLabel}
          employees={employees}
          from={range.from}
          holidays={holidays}
          leaves={leaves}
          onCreate={(employeeId, date) => handleCreate({ date, employeeId })}
          onOpenDraft={handleOpenDraft}
          onOpenOpenShift={handleOpenOpenShift}
          onOpenShift={handleOpenShift}
          onOpenStaffing={handleOpenStaffing}
          openShifts={openShifts}
          otherStoreShifts={otherStoreShifts}
          pendingSubstitutes={pendingSubstitutes}
          shifts={shifts}
          staffing={staffing?.days ?? []}
        />
      ) : (
        <CalendarBox breakPatterns={breaks.patterns}>
          <EventCalendar
            areEventsDraggable={canUpdate}
            areEventsResizable={canUpdate}
            defaultPreferences={{ ampm: false, weekStartsOn: 0 }}
            displayTimezone={STORE_TIMEZONE}
            eventCreation={canCreate}
            events={events}
            localeText={localeText}
            onEventEditingStart={handleEventEditingStart}
            onEventsChange={handleEventsChange}
            onViewChange={(value: AttendanceCalendarView) => setView(value)}
            onVisibleDateChange={(value) =>
              setDate(dayjs(value).tz(STORE_TIMEZONE).format("YYYY-MM-DD"))
            }
            preferencesMenuConfig={{
              toggleEmptyDaysInAgenda: false,
            }}
            resources={resources}
            view={view}
            viewConfig={viewConfig}
            views={[...ATTENDANCE_CALENDAR_VIEWS]}
            visibleDate={visibleDate}
          />
        </CalendarBox>
      )}
    </>
  );
};

export default Calendar;
