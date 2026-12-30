"use client";

import dayjs, { type Dayjs } from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import {
  type BaseSyntheticEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useForm, useWatch } from "react-hook-form";

import { type ShiftForm, useShiftFormSchema } from "./definitions";

import FormBox from "@/components/FormBox";
import NumberSpinner from "@/components/NumberSpinner";

import { NORMAL_DAILY_WORK_HOURS } from "@/constants/attendance";
import { STORE_TIMEZONE } from "@/constants/timezone";

import { useEmployeeLabels } from "@/hooks/useEmployeeLabels";

import { zodResolver } from "@hookform/resolvers/zod";

import { Delete, EventBusy } from "@mui/icons-material";
import {
  Alert,
  Button,
  Checkbox,
  Chip,
  FormControlLabel,
  FormHelperText,
  ListItemText,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import { DateTimePicker } from "@mui/x-date-pickers/DateTimePicker";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { attendanceScheduledDayKindValues } from "@/types/api";
import type {
  AttendanceEmployeeSummary,
  AttendanceShift,
  AttendanceShiftDraft,
  AttendanceShiftType,
  AttendanceTeam,
} from "@/types/attendance";

import {
  attendanceCalendarRange,
  attendancePath,
  WEEK_DAYS,
} from "@/utils/attendance";
import { fetcher } from "@/utils/fetcher";
import { getErrorMessage } from "@/utils/errors";
import { getSingleDaySchedule } from "@/utils/openingHours";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

const StartButton = styled(Button)({
  alignSelf: "flex-start",
});

const ChipStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(1),
}));

const RECENT_TIMES_LIMIT = 4;

const VALIDATION_DELAY_MS = 400;

const FALLBACK_START_TIME = "09:00";

const DAY_MS = 24 * 60 * 60 * 1000;

const atTimeAfter = (from: Dayjs, time: string) => {
  const [hour, minute] = time.split(":").map(Number);
  const candidate = from.hour(hour).minute(minute).second(0).millisecond(0);

  return candidate.isBefore(from) ? candidate.add(1, "day") : candidate;
};

const storeTime = (value: string) =>
  dayjs(value).tz(STORE_TIMEZONE).format("HH:mm");

const storeDate = (value: string) =>
  dayjs(value).tz(STORE_TIMEZONE).format("YYYY-MM-DD");

export type ShiftChange = Pick<
  AttendanceShift,
  "employeeId" | "endsAt" | "startsAt"
> & {
  dayKind?: (typeof attendanceScheduledDayKindValues)[number];
  teamId?: string | null;
};

interface ShiftDialogProps {
  date?: string;
  draft?: AttendanceShiftDraft;
  employeeId?: string;
  employees: AttendanceEmployeeSummary[];
  mutate: () => void;
  onCancelShift?: (shift: AttendanceShift) => void;
  onDeleteDraft?: (draft: AttendanceShiftDraft) => void;
  onUpdateShift?: (
    shift: AttendanceShift,
    change: ShiftChange,
  ) => Promise<boolean>;
  openingHours: string;
  organizationSlug: string;
  recentShifts?: AttendanceShift[];
  shift?: AttendanceShift;
  shiftTypes: AttendanceShiftType[];
  startTime?: string;
  teams: AttendanceTeam[];
}

const ShiftDialog = ({
  date: initialDate,
  draft,
  employeeId: initialEmployeeId,
  employees,
  mutate,
  onCancelShift,
  onDeleteDraft,
  onUpdateShift,
  openingHours,
  organizationSlug,
  recentShifts = [],
  shift,
  shiftTypes,
  startTime: initialStartTime,
  teams,
}: ShiftDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const tAttendance = useTranslations("attendance");

  const employeeLabels = useEmployeeLabels(employees);
  const shiftFormSchema = useShiftFormSchema();

  const editing = shift ?? draft;

  const day = initialDate
    ? dayjs.tz(initialDate, STORE_TIMEZONE)
    : dayjs().tz(STORE_TIMEZONE).add(1, "day");

  const schedule = getSingleDaySchedule(openingHours, day);
  const opensAt = atTimeAfter(
    day.startOf("day"),
    schedule?.startTime ?? FALLBACK_START_TIME,
  );
  const closesAt = schedule && atTimeAfter(opensAt, schedule.endTime);

  const timePresets = useMemo(() => {
    if (shiftTypes.length)
      return shiftTypes.map(({ endTime, name, startTime }) => ({
        label: `${name} ${startTime}–${endTime}`,
        time: [startTime, endTime] as [string, string],
      }));

    const counts = new Map<string, number>();

    for (const { endsAt, startsAt, status } of recentShifts) {
      if (status === "cancelled") continue;

      const key = `${storeTime(startsAt)}-${storeTime(endsAt)}`;

      counts.set(key, (counts.get(key) ?? 0) + 1);
    }

    return [...counts]
      .sort(([, a], [, b]) => b - a)
      .slice(0, RECENT_TIMES_LIMIT)
      .map(([key]) => {
        const time = key.split("-") as [string, string];

        return { label: time.join("–"), time };
      });
  }, [recentShifts, shiftTypes]);

  const presetTime = timePresets[0]?.time;
  const defaultStartsAt = initialStartTime
    ? atTimeAfter(day.startOf("day"), initialStartTime)
    : presetTime
      ? atTimeAfter(day.startOf("day"), presetTime[0])
      : opensAt;
  const normalEndsAt = (initialStartTime ? defaultStartsAt : opensAt).add(
    NORMAL_DAILY_WORK_HOURS,
    "hour",
  );
  const defaultEndsAt =
    presetTime && (!initialStartTime || initialStartTime === presetTime[0])
      ? atTimeAfter(defaultStartsAt, presetTime[1])
      : closesAt && closesAt.isBefore(normalEndsAt)
        ? closesAt
        : normalEndsAt;

  const sharedTeams = (ids: string[]) =>
    teams.filter(({ employeeIds }) =>
      ids.every((id) => employeeIds.includes(id)),
    );

  const soleTeamId = (ids: string[]) => {
    const shared = ids.length ? sharedTeams(ids) : [];

    return shared.length === 1 ? shared[0].id : "";
  };

  const {
    control,
    formState: { errors, isSubmitted },
    handleSubmit,
    register,
    setValue,
  } = useForm<ShiftForm>({
    defaultValues: editing
      ? {
          dayKind:
            !editing.dayKind || editing.dayKind === "holiday"
              ? "workday"
              : editing.dayKind,
          days: [storeDate(editing.startsAt)],
          draft: !!draft,
          employeeIds: editing.employeeId ? [editing.employeeId] : [],
          endsAt: editing.endsAt,
          repeatWeeks: 1,
          startsAt: editing.startsAt,
          teamId: editing.teamId ?? "",
        }
      : {
          dayKind: "workday",
          days: [day.format("YYYY-MM-DD")],
          draft: false,
          employeeIds: initialEmployeeId ? [initialEmployeeId] : [],
          endsAt: defaultEndsAt.toISOString(),
          repeatWeeks: 1,
          startsAt: defaultStartsAt.toISOString(),
          teamId: soleTeamId(initialEmployeeId ? [initialEmployeeId] : []),
        },
    resolver: zodResolver(shiftFormSchema),
  });

  const values = useWatch({ control });

  const {
    dayKind,
    days = [],
    draft: savesDraft,
    employeeIds = [],
    endsAt,
    repeatWeeks,
    startsAt,
    teamId,
  } = values;

  const rotatingIds = new Set(
    employees
      .filter(({ regularLeaveWeekday }) => regularLeaveWeekday === null)
      .map(({ id }) => id),
  );

  const rotating = employeeIds.some((id) => rotatingIds.has(id));

  const [conflict, setConflict] = useState<{
    message: string;
    requestKey: string;
  }>();

  const shiftsPath = attendancePath(organizationSlug, "org", "shifts");
  const draftsPath = attendancePath(organizationSlug, "org", "shift-drafts");

  const buildUpdate = ({
    dayKind,
    employeeIds: [employeeId],
    endsAt,
    startsAt,
    teamId,
  }: ShiftForm): ShiftChange => ({
    dayKind: rotatingIds.has(employeeId) ? dayKind : undefined,
    employeeId,
    endsAt,
    startsAt,
    teamId: teamId || null,
  });

  const dayOffsets = ({
    days,
    repeatWeeks,
    startsAt,
  }: Pick<ShiftForm, "days" | "repeatWeeks" | "startsAt">) =>
    Array.from({ length: repeatWeeks }, (_, week) =>
      days.map(
        (date) =>
          dayjs.utc(date).diff(dayjs.utc(storeDate(startsAt)), "day") +
          week * WEEK_DAYS,
      ),
    ).flat();

  const buildCreate = (form: ShiftForm) => ({
    shifts: form.employeeIds.flatMap((employeeId) =>
      dayOffsets(form).map((offset) =>
        buildUpdate({
          ...form,
          employeeIds: [employeeId],
          endsAt: dayjs(form.endsAt).add(offset, "day").toISOString(),
          startsAt: dayjs(form.startsAt).add(offset, "day").toISOString(),
        }),
      ),
    ),
  });

  const buildRequest = (form: ShiftForm) =>
    editing
      ? {
          body: buildUpdate(form),
          method: "PATCH",
          url: `${shift ? shiftsPath : draftsPath}/${editing.id}`,
        }
      : {
          body: buildCreate(form),
          method: "POST",
          url: form.draft ? draftsPath : shiftsPath,
        };

  const request = (() => {
    const parsed = shiftFormSchema.safeParse(values);

    if (!parsed.success) return undefined;

    return parsed.data.draft
      ? { body: buildCreate(parsed.data), method: "POST", url: shiftsPath }
      : buildRequest(parsed.data);
  })();

  const requestKey = request && JSON.stringify(request);

  useEffect(() => {
    if (!requestKey) return;

    const { body, method, url } = JSON.parse(requestKey) as NonNullable<
      typeof request
    >;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        await fetcher(url, {
          body: JSON.stringify({ ...body, dryRun: true }),
          headers: { "Content-Type": "application/json" },
          method,
          signal: controller.signal,
        });

        setConflict(undefined);
      } catch (error) {
        if (!controller.signal.aborted)
          setConflict({
            message: getErrorMessage(error),
            requestKey,
          });
      }
    }, VALIDATION_DELAY_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [requestKey, tAttendance]);

  // 年份打到一半時開始日期會落在幾百年前，那時的差距不能當成班次長度
  const shiftLength = useRef(0);

  const handleStartsAtChange = (date: Dayjs | null) => {
    setValue("startsAt", date?.isValid() ? date.toISOString() : "", {
      shouldValidate: isSubmitted,
    });

    if (date?.isValid() && storeDate(date.toISOString()) !== days[0])
      setValue("days", [storeDate(date.toISOString())]);

    if (startsAt && endsAt) {
      const duration = dayjs(endsAt).diff(startsAt);
      if (duration > 0 && duration <= DAY_MS) shiftLength.current = duration;
    }

    if (
      date?.isValid() &&
      endsAt &&
      shiftLength.current &&
      !date.isBefore(endsAt)
    )
      setValue(
        "endsAt",
        date.add(shiftLength.current, "millisecond").toISOString(),
        { shouldValidate: isSubmitted },
      );
  };

  // 開始日期跟著最早的一天
  const handleDayToggle = (date: string) => {
    const nextDays = (
      days.includes(date)
        ? days.filter((item) => item !== date)
        : [...days, date]
    ).sort();

    if (!nextDays.length || !startsAt) return;

    const offset = dayjs
      .utc(nextDays[0])
      .diff(dayjs.utc(storeDate(startsAt)), "day");

    setValue("days", nextDays);
    setValue("startsAt", dayjs(startsAt).add(offset, "day").toISOString());
    if (endsAt)
      setValue("endsAt", dayjs(endsAt).add(offset, "day").toISOString());
  };

  const handleEmployeeIdsChange = (ids: string[]) => {
    setValue("employeeIds", ids, { shouldValidate: isSubmitted });

    if (!sharedTeams(ids).some(({ id }) => id === teamId))
      setValue("teamId", soleTeamId(ids));
  };

  const handleTimePreset = ([start, end]: [string, string]) => {
    const base = (startsAt ? dayjs(startsAt).tz(STORE_TIMEZONE) : day).startOf(
      "day",
    );
    const nextStartsAt = atTimeAfter(base, start);

    setValue("startsAt", nextStartsAt.toISOString(), {
      shouldValidate: isSubmitted,
    });
    setValue("endsAt", atTimeAfter(nextStartsAt, end).toISOString(), {
      shouldValidate: isSubmitted,
    });
  };

  const employeeNames = (ids: string[]) =>
    format.list(
      ids.map((id) => employeeLabels.get(id) ?? ""),
      "enumeration",
    );

  const lastShiftDate = endsAt
    ? dayjs(endsAt)
        .subtract(1, "millisecond")
        .tz(STORE_TIMEZONE)
        .add(
          startsAt && !editing
            ? Math.max(
                0,
                ...dayOffsets({
                  days,
                  repeatWeeks: repeatWeeks ?? 1,
                  startsAt,
                }),
              )
            : 0,
          "day",
        )
        .format("YYYY-MM-DD")
    : "";

  const unqualifiedIds = employees
    .filter(
      ({ healthCheckExpiresOn, hygieneTrainingStatus, id }) =>
        employeeIds.includes(id) &&
        (!healthCheckExpiresOn ||
          healthCheckExpiresOn < lastShiftDate ||
          hygieneTrainingStatus === "invalid"),
    )
    .map(({ id }) => id);

  const onSubmitHandler = async (form: ShiftForm) => {
    setDialog({ confirmLoading: true });

    if (shift && onUpdateShift) {
      if (await onUpdateShift(shift, buildUpdate(form))) closeDialog();
      else setDialog({ confirmLoading: false });

      return;
    }

    try {
      const { body, method, url } = buildRequest(form);
      const offsets = dayOffsets(form);

      await fetcher(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      enqueueSnackbar(
        draft
          ? tAttendance("shiftDrafts.updated", {
              name: draft.employeeName ?? employeeNames(form.employeeIds),
            })
          : tAttendance(
              form.draft ? "shiftDrafts.created" : "schedule.shiftCreated",
              {
                count: offsets.length * form.employeeIds.length,
                dates: format.dateTimeRange(
                  dayjs(form.startsAt).add(offsets[0], "day").toDate(),
                  dayjs(form.startsAt).add(offsets.at(-1)!, "day").toDate(),
                  "monthDay",
                  { timeZone: STORE_TIMEZONE },
                ),
                name: employeeNames(form.employeeIds),
              },
            ),
        { variant: "success" },
      );

      closeDialog();

      mutate();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), {
        variant: "error",
      });

      setDialog({ confirmLoading: false });
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id="attendance-shift-form" onSubmit={onSubmit}>
      <TextField
        error={!!errors.employeeIds}
        fullWidth
        helperText={errors.employeeIds?.message}
        label={tAttendance("employee")}
        onChange={(event) => {
          const { value } = event.target as { value: string | string[] };

          handleEmployeeIdsChange(Array.isArray(value) ? value : [value]);
        }}
        required
        select
        slotProps={{
          select: editing
            ? undefined
            : {
                MenuProps: { slotProps: { paper: { sx: { maxHeight: 320 } } } },
                multiple: true,
                renderValue: (selected) =>
                  employeeNames(
                    Array.isArray(selected) ? selected : [selected],
                  ),
              },
        }}
        value={editing ? (employeeIds[0] ?? "") : employeeIds}
      >
        {employees.map(({ email, id, name }) => (
          <MenuItem key={id} value={id}>
            {!editing && <Checkbox checked={employeeIds.includes(id)} />}
            <ListItemText
              primary={name}
              secondary={email}
              slotProps={{ secondary: { variant: "caption" } }}
            />
          </MenuItem>
        ))}
      </TextField>
      {!!unqualifiedIds.length && (
        <Alert severity="warning">
          {tAttendance("foodHygiene.shiftWarning", {
            names: employeeNames(unqualifiedIds),
          })}
        </Alert>
      )}
      {!!teams.length && (
        <TextField
          fullWidth
          label={tAttendance("team")}
          onChange={(event) => setValue("teamId", event.target.value)}
          select
          slotProps={{
            inputLabel: { shrink: true },
            select: { displayEmpty: true },
          }}
          value={teamId}
        >
          <MenuItem value="">{tAttendance("noTeam")}</MenuItem>
          {sharedTeams(employeeIds).map(({ id, name }) => (
            <MenuItem key={id} value={id}>
              {name}
            </MenuItem>
          ))}
        </TextField>
      )}
      {!!timePresets.length && (
        <ChipStack direction="row">
          <Typography color="textSecondary" variant="body2">
            {tAttendance(
              shiftTypes.length ? "shiftTypes.label" : "schedule.recentTimes",
            )}
          </Typography>
          {timePresets.map(({ label, time }) => (
            <Chip
              key={label}
              label={label}
              onClick={() => handleTimePreset(time)}
              size="small"
              variant="outlined"
            />
          ))}
        </ChipStack>
      )}
      <DateTimePicker
        label={tAttendance("startsAt")}
        onChange={handleStartsAtChange}
        slotProps={{
          textField: {
            error: !!errors.startsAt,
            fullWidth: true,
            helperText: errors.startsAt?.message,
            required: true,
          },
        }}
        timezone={STORE_TIMEZONE}
        value={startsAt ? dayjs(startsAt) : null}
      />
      <DateTimePicker
        label={tAttendance("endsAt")}
        minDateTime={startsAt ? dayjs(startsAt) : undefined}
        onChange={(date) =>
          setValue("endsAt", date?.isValid() ? date.toISOString() : "", {
            shouldValidate: isSubmitted,
          })
        }
        slotProps={{
          textField: {
            error: !!errors.endsAt,
            fullWidth: true,
            helperText: errors.endsAt?.message,
            required: true,
          },
        }}
        timezone={STORE_TIMEZONE}
        value={endsAt ? dayjs(endsAt) : null}
      />
      {rotating && (
        <TextField
          error={!!errors.dayKind}
          fullWidth
          helperText={errors.dayKind?.message}
          label={tAttendance("dayKind.label")}
          required
          select
          value={dayKind}
          {...register("dayKind")}
        >
          {attendanceScheduledDayKindValues.map((value) => (
            <MenuItem key={value} value={value}>
              {tAttendance(`dayKind.options.${value}`)}
            </MenuItem>
          ))}
        </TextField>
      )}
      {!editing && startsAt && (
        <ChipStack
          aria-label={tAttendance("schedule.shiftDays")}
          direction="row"
          role="group"
        >
          <Typography color="textSecondary" variant="body2">
            {tAttendance("schedule.shiftDays")}
          </Typography>
          {Array.from({ length: WEEK_DAYS }, (_, index) => {
            const day = attendanceCalendarRange(
              "week",
              storeDate(startsAt),
            ).from.add(index, "day");
            const date = day.format("YYYY-MM-DD");
            const selected = days.includes(date);

            return (
              <Chip
                aria-pressed={selected}
                color={selected ? "primary" : undefined}
                key={date}
                label={format.dateTime(day.toDate(), {
                  day: "numeric",
                  month: "numeric",
                  timeZone: STORE_TIMEZONE,
                  weekday: "short",
                })}
                onClick={() => handleDayToggle(date)}
                size="small"
                variant={selected ? "filled" : "outlined"}
              />
            );
          })}
        </ChipStack>
      )}
      {!editing && (
        <NumberSpinner
          error={!!errors.repeatWeeks}
          fullWidth
          helperText={errors.repeatWeeks?.message}
          label={tAttendance("repeatWeeks")}
          max={12}
          min={1}
          onValueChange={(value) =>
            setValue("repeatWeeks", value ?? 1, { shouldValidate: isSubmitted })
          }
          value={repeatWeeks}
        />
      )}
      {!editing && (
        <FormControlLabel
          control={
            <Checkbox
              checked={savesDraft}
              onChange={(_, checked) => setValue("draft", checked)}
            />
          }
          label={tAttendance("shiftDrafts.saveAsDraft")}
        />
      )}
      {!editing && !savesDraft && (
        <FormHelperText>{tAttendance("schedule.notifyHint")}</FormHelperText>
      )}
      {conflict &&
        conflict.requestKey === requestKey &&
        (savesDraft ? (
          <Alert severity="warning">
            {tAttendance("shiftDrafts.conflict", { reason: conflict.message })}
          </Alert>
        ) : (
          <FormHelperText error>{conflict.message}</FormHelperText>
        ))}
      {draft && onDeleteDraft && (
        <StartButton
          color="error"
          onClick={() => {
            closeDialog();
            onDeleteDraft(draft);
          }}
          startIcon={<Delete />}
        >
          {tAttendance("shiftDrafts.delete")}
        </StartButton>
      )}
      {shift && onCancelShift && (
        <StartButton
          color="error"
          onClick={() => {
            closeDialog();
            onCancelShift(shift);
          }}
          startIcon={<EventBusy />}
        >
          {tAttendance("cancelShift")}
        </StartButton>
      )}
    </FormBox>
  );
};

export default ShiftDialog;
