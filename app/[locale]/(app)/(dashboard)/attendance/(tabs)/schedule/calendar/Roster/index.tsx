"use client";

import dayjs, { type Dayjs } from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useFormatter, useTranslations } from "next-intl";

import { STORE_TIMEZONE } from "@/constants/timezone";

import { Add } from "@mui/icons-material";
import {
  Box,
  ButtonBase,
  Link,
  IconButton,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import type {
  AttendanceCalendarDayKinds,
  AttendanceEmployeeSummary,
  AttendanceOpenShift,
  AttendanceOtherStoreShift,
  AttendanceRequest,
  AttendanceShift,
  AttendanceShiftDraft,
  AttendanceStaffingDay,
} from "@/types/attendance";

import {
  getStaffShortage,
  getStatutoryLeaveName,
  WEEK_DAYS,
} from "@/utils/attendance";
import { scheduledHours } from "@/utils/scheduledHours";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

type EntryTone = "draft" | "shift" | "vacant";

const DesktopContainer = styled(TableContainer)(({ theme }) => ({
  display: "none",
  maxHeight: 720,
  [theme.breakpoints.up("md")]: { display: "block" },
})) as typeof TableContainer;

const MobileStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
  [theme.breakpoints.up("md")]: { display: "none" },
}));

const RosterTable = styled(Table)({
  minWidth: 960,
  tableLayout: "fixed",
});

const DayCell = styled(TableCell)(({ theme }) => ({
  borderLeft: `1px solid ${theme.vars.palette.divider}`,
  padding: theme.spacing(0.5),
  verticalAlign: "top",
}));

const EmployeeCell = styled(TableCell)(({ theme }) => ({
  background: theme.vars.palette.background.paper,
  left: 0,
  overflowWrap: "anywhere",
  position: "sticky",
  verticalAlign: "top",
  width: 176,
  zIndex: 1,
}));

const CornerCell = styled(EmployeeCell)({
  zIndex: 3,
});

const CellStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(0.5),
}));

const EntryButton = styled(ButtonBase, {
  shouldForwardProp: (prop) => prop !== "tone",
})<{ tone: EntryTone }>(({ theme, tone }) => {
  const color = tone === "vacant" ? "error" : "primary";

  return {
    alignItems: "flex-start",
    backgroundColor: `rgba(${theme.vars.palette[color].mainChannel} / ${tone === "shift" ? 0.16 : 0.06})`,
    border: `1px ${tone === "shift" ? "solid" : "dashed"} ${theme.vars.palette[color].main}`,
    borderRadius: theme.shape.borderRadius,
    display: "flex",
    flexDirection: "column",
    padding: theme.spacing(0.5, 1),
    textAlign: "left",
    width: "100%",
  };
});

const OtherStoreBox = styled(Box)(({ theme }) => ({
  border: `1px dotted ${theme.vars.palette.text.secondary}`,
  borderRadius: theme.shape.borderRadius,
  display: "flex",
  flexDirection: "column",
  padding: theme.spacing(0.5, 1),
}));

const DayPaper = styled(Paper)(({ theme }) => ({
  padding: theme.spacing(1.5),
})) as typeof Paper;

const DayHeaderStack = styled(Stack)({
  alignItems: "center",
  justifyContent: "space-between",
});

const storeDate = (value: string) =>
  dayjs(value).tz(STORE_TIMEZONE).format("YYYY-MM-DD");

interface Entry {
  date: string;
  details: string[];
  employeeId: string | null;
  employeeName: string | null;
  endsAt: string;
  id: string;
  onClick: () => void;
  startsAt: string;
  tone: EntryTone;
}

interface RosterProps extends AttendanceCalendarDayKinds {
  canCreate: boolean;
  drafts: AttendanceShiftDraft[];
  employeeLabel: (employeeId: string, name: string) => string;
  employees: AttendanceEmployeeSummary[];
  from: Dayjs;
  leaves: AttendanceRequest[];
  onCreate: (employeeId: string | undefined, date: string) => void;
  onOpenDraft: (draft: AttendanceShiftDraft) => void;
  onOpenOpenShift: (openShift: AttendanceOpenShift) => void;
  onOpenShift: (shift: AttendanceShift) => void;
  onOpenStaffing: (day: AttendanceStaffingDay) => void;
  openShifts: AttendanceOpenShift[];
  otherStoreShifts: AttendanceOtherStoreShift[];
  shifts: AttendanceShift[];
  staffing: AttendanceStaffingDay[];
}

const Roster = ({
  canCreate,
  dayKinds,
  drafts,
  employeeLabel,
  employees,
  from,
  holidays,
  leaves,
  onCreate,
  onOpenDraft,
  onOpenOpenShift,
  onOpenShift,
  onOpenStaffing,
  openShifts,
  otherStoreShifts,
  pendingSubstitutes,
  shifts,
  staffing,
}: RosterProps) => {
  const format = useFormatter();

  const tAttendance = useTranslations("attendance");
  const tCommon = useTranslations("common");

  const today = dayjs().tz(STORE_TIMEZONE).format("YYYY-MM-DD");

  const days = Array.from({ length: WEEK_DAYS }, (_, index) => {
    const day = from.add(index, "day");
    const date = day.format("YYYY-MM-DD");

    return {
      date,
      holidayName: holidays.find((holiday) => holiday.date === date)?.name,
      isToday: date === today,
      label: format.dateTime(day.toDate(), {
        day: "numeric",
        month: "numeric",
        timeZone: STORE_TIMEZONE,
        weekday: "short",
      }),
      start: day,
    };
  });

  const entries: Entry[] = [
    ...shifts
      .filter(({ status }) => status !== "cancelled")
      .map((shift) => ({
        ...shift,
        date: storeDate(shift.startsAt),
        details: shift.teamName ? [shift.teamName] : [],
        onClick: () => onOpenShift(shift),
        tone: "shift" as const,
      })),
    ...drafts.map((draft) => ({
      ...draft,
      date: storeDate(draft.startsAt),
      details: [
        tAttendance("shiftDrafts.label"),
        ...(draft.employeeId ? [] : [tAttendance("shiftDrafts.shortStaffed")]),
        ...(draft.teamName ? [draft.teamName] : []),
      ],
      onClick: () => onOpenDraft(draft),
      tone: draft.employeeId ? ("draft" as const) : ("vacant" as const),
    })),
    ...openShifts.map((openShift) => ({
      ...openShift,
      date: storeDate(openShift.startsAt),
      details: [
        tAttendance("openShifts.label"),
        ...(openShift.teamName ? [openShift.teamName] : []),
        tAttendance("openShifts.claims", { count: openShift.claims }),
      ],
      employeeId: null,
      employeeName: null,
      onClick: () => onOpenOpenShift(openShift),
      tone: "vacant" as const,
    })),
  ].sort((a, b) => a.startsAt.localeCompare(b.startsAt));

  const vacancies = entries.filter(({ employeeId }) => !employeeId);

  const absencesOn = (date: string, start: Dayjs) => [
    ...leaves
      .filter(
        ({ endsAt, startsAt }) =>
          start.add(1, "day").isAfter(startsAt) && start.isBefore(endsAt),
      )
      .map((leave) => ({
        employeeId: leave.employeeId,
        employeeName: leave.employeeName,
        id: leave.id,
        isLeave: true,
        label: getStatutoryLeaveName(tAttendance, {
          name: leave.leaveTypeName ?? "",
          statutoryKind: leave.leaveTypeStatutoryKind ?? "custom",
        }),
      })),
    ...dayKinds
      .filter((item) => item.date === date)
      .map(({ dayKind, employeeId, employeeName, holidayName }) => ({
        employeeId,
        employeeName,
        id: `${dayKind}-${employeeId}`,
        isLeave: false,
        label: holidayName ?? tAttendance(`dayKind.options.${dayKind}`),
      })),
    ...pendingSubstitutes
      .filter((item) => item.date === date)
      .map(({ employeeId, employeeName, holidayName }) => ({
        employeeId,
        employeeName,
        id: `pending-substitute-${employeeId}`,
        isLeave: false,
        label: tAttendance("schedule.roster.pendingSubstitute", {
          holiday: holidayName,
        }),
      })),
  ];

  const period = ({ endsAt, startsAt }: Pick<Entry, "endsAt" | "startsAt">) =>
    [startsAt, endsAt]
      .map((value) =>
        format.dateTime(new Date(value), "time", { timeZone: STORE_TIMEZONE }),
      )
      .join("–");

  const renderStaffing = (date: string) => {
    const day = staffing.find((item) => item.date === date);
    // 單量資料不足時只剩每團隊一人的下限，顯示缺人會誤導
    const hours =
      date < today
        ? []
        : (day?.hours.filter(({ forecastOrders }) => forecastOrders !== null) ??
          []);
    if (!day || !hours.length) return;

    const shortage = Math.max(
      ...hours.map(({ requiredStaff, scheduledStaff }) =>
        getStaffShortage(requiredStaff, scheduledStaff),
      ),
    );

    return (
      <Link
        color={shortage > 0 ? "error" : "textSecondary"}
        component="button"
        onClick={() => onOpenStaffing(day)}
        type="button"
        variant="caption"
      >
        {shortage > 0
          ? tAttendance("staffing.dayShortage", { count: shortage })
          : tAttendance("staffing.enough")}
      </Link>
    );
  };

  const nameOf = (employeeId: string, name: string | null) =>
    employeeLabel(employeeId, name ?? "");

  const renderEntry = (entry: Entry, showsName: boolean) => {
    const details = entry.details.join(tCommon("middleDot"));

    return (
      <EntryButton key={entry.id} onClick={entry.onClick} tone={entry.tone}>
        {showsName && entry.employeeId && (
          <Typography variant="subtitle2">
            {nameOf(entry.employeeId, entry.employeeName)}
          </Typography>
        )}
        <Typography variant="body2">{period(entry)}</Typography>
        {details && (
          <Typography color="textSecondary" variant="caption">
            {details}
          </Typography>
        )}
      </EntryButton>
    );
  };

  const renderOtherStoreShift = (
    shift: AttendanceOtherStoreShift,
    showsName: boolean,
  ) => (
    <OtherStoreBox key={shift.id}>
      {showsName && (
        <Typography variant="subtitle2">
          {nameOf(shift.employeeId, shift.employeeName)}
        </Typography>
      )}
      <Typography color="textSecondary" variant="body2">
        {period(shift)}
      </Typography>
      <Typography color="textSecondary" variant="caption">
        {shift.organizationName}
      </Typography>
    </OtherStoreBox>
  );

  return (
    <>
      <DesktopContainer component={Paper} variant="outlined">
        <RosterTable
          aria-label={tAttendance("schedule.roster.label")}
          size="small"
          stickyHeader
        >
          <TableHead>
            <TableRow>
              <CornerCell>{tAttendance("employee")}</CornerCell>
              {days.map(({ date, holidayName, isToday, label }) => (
                <DayCell align="center" key={date}>
                  <Typography
                    color={isToday ? "primary" : undefined}
                    variant="subtitle2"
                  >
                    {label}
                  </Typography>
                  {holidayName && (
                    <Typography color="error" component="p" variant="caption">
                      {holidayName}
                    </Typography>
                  )}
                  {renderStaffing(date)}
                </DayCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {!!vacancies.length && (
              <TableRow>
                <EmployeeCell component="th" scope="row">
                  <Typography color="error" variant="subtitle2">
                    {tAttendance("schedule.roster.vacant")}
                  </Typography>
                </EmployeeCell>
                {days.map(({ date }) => (
                  <DayCell key={date}>
                    <CellStack>
                      {vacancies
                        .filter((entry) => entry.date === date)
                        .map((entry) => renderEntry(entry, false))}
                    </CellStack>
                  </DayCell>
                ))}
              </TableRow>
            )}
            {employees.map(({ id, name }) => {
              const label = employeeLabel(id, name);
              const own = entries.filter(({ employeeId }) => employeeId === id);
              const draftCount = own.filter(
                ({ tone }) => tone === "draft",
              ).length;
              const hours = shifts
                .filter(({ employeeId }) => employeeId === id)
                .reduce(
                  (total, shift) =>
                    total +
                    scheduledHours(
                      shift,
                      from.valueOf(),
                      from.add(WEEK_DAYS, "day").valueOf(),
                    ),
                  0,
                );

              return (
                <TableRow key={id}>
                  <EmployeeCell component="th" scope="row">
                    <Typography variant="subtitle2">{label}</Typography>
                    <Typography
                      color="textSecondary"
                      component="p"
                      variant="caption"
                    >
                      {tAttendance("schedule.scheduledHours", {
                        hours: format.number(hours, {
                          maximumFractionDigits: 2,
                        }),
                      })}
                    </Typography>
                    {!!draftCount && (
                      <Typography
                        color="textSecondary"
                        component="p"
                        variant="caption"
                      >
                        {tAttendance("schedule.roster.drafts", {
                          count: draftCount,
                        })}
                      </Typography>
                    )}
                  </EmployeeCell>
                  {days.map(({ date, label: dayLabel, start }) => {
                    const cellEntries = own.filter(
                      (entry) => entry.date === date,
                    );
                    const addLabel = tAttendance("schedule.roster.addFor", {
                      date: dayLabel,
                      name: label,
                    });

                    return (
                      <DayCell key={date}>
                        <CellStack>
                          {absencesOn(date, start)
                            .filter(({ employeeId }) => employeeId === id)
                            .map((absence) => (
                              <Typography
                                align="center"
                                color={
                                  absence.isLeave ? "error" : "textSecondary"
                                }
                                key={absence.id}
                                variant="caption"
                              >
                                {absence.label}
                              </Typography>
                            ))}
                          {cellEntries.map((entry) =>
                            renderEntry(entry, false),
                          )}
                          {otherStoreShifts
                            .filter(
                              ({ employeeId, startsAt }) =>
                                employeeId === id &&
                                storeDate(startsAt) === date,
                            )
                            .map((shift) =>
                              renderOtherStoreShift(shift, false),
                            )}
                          {canCreate && !cellEntries.length && (
                            <Tooltip title={addLabel}>
                              <IconButton
                                aria-label={addLabel}
                                onClick={() => onCreate(id, date)}
                                size="small"
                                sx={{ alignSelf: "center" }}
                              >
                                <Add color="disabled" fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          )}
                        </CellStack>
                      </DayCell>
                    );
                  })}
                </TableRow>
              );
            })}
          </TableBody>
        </RosterTable>
      </DesktopContainer>
      <MobileStack>
        {days.map(({ date, holidayName, isToday, label, start }) => {
          const dayEntries = entries.filter((entry) => entry.date === date);
          const absences = absencesOn(date, start);
          const addLabel = tAttendance("schedule.roster.addOn", {
            date: label,
          });

          return (
            <DayPaper
              aria-label={label}
              component="section"
              key={date}
              variant="outlined"
            >
              <CellStack>
                <DayHeaderStack direction="row">
                  <Typography
                    color={isToday ? "primary" : undefined}
                    component="h2"
                    variant="subtitle1"
                  >
                    {[label, ...(holidayName ? [holidayName] : [])].join(
                      tCommon("middleDot"),
                    )}
                  </Typography>
                  {canCreate && (
                    <IconButton
                      aria-label={addLabel}
                      color="primary"
                      onClick={() => onCreate(undefined, date)}
                      size="small"
                    >
                      <Add />
                    </IconButton>
                  )}
                </DayHeaderStack>
                {renderStaffing(date)}
                {dayEntries.map((entry) => renderEntry(entry, true))}
                {!dayEntries.length && (
                  <Typography color="textSecondary" variant="body2">
                    {tAttendance("schedule.roster.empty")}
                  </Typography>
                )}
                {otherStoreShifts
                  .filter(({ startsAt }) => storeDate(startsAt) === date)
                  .map((shift) => renderOtherStoreShift(shift, true))}
                {!!absences.length && (
                  <Typography color="textSecondary" variant="caption">
                    {format.list(
                      absences.map(({ employeeId, employeeName, label }) =>
                        [nameOf(employeeId, employeeName), label].join(
                          tCommon("middleDot"),
                        ),
                      ),
                      "enumeration",
                    )}
                  </Typography>
                )}
              </CellStack>
            </DayPaper>
          );
        })}
      </MobileStack>
    </>
  );
};

export default Roster;
