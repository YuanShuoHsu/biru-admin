"use client";

import dayjs, { type Dayjs } from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent, useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import useSWR from "swr";

import { type LeaveForm, useLeaveFormSchema } from "./definitions";

import FormBox from "@/components/FormBox";

import { MAX_PAGE_SIZE } from "@/constants/pagination";
import { STORE_TIMEZONE } from "@/constants/timezone";

import { zodResolver } from "@hookform/resolvers/zod";

import {
  Alert,
  ListSubheader,
  MenuItem,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { DateTimePicker } from "@mui/x-date-pickers/DateTimePicker";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { statutoryLeaveKindValues } from "@/types/api";
import type {
  AttendanceLeaveBalancePage,
  AttendanceLeaveCase,
  AttendanceLeaveEstimate,
  AttendanceLeaveType,
  AttendanceShift,
} from "@/types/attendance";

import {
  attendancePath,
  formatLeaveDuration,
  getStatutoryLeaveName,
  isChildLeave,
} from "@/utils/attendance";
import { fetcher } from "@/utils/fetcher";
import { getErrorMessage } from "@/utils/errors";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

const LEAVE_TYPE_GROUPS = ["general", "event", "custom"] as const;

const LEAVE_SPANS = ["allDay", "partial"] as const;

type LeaveSpan = (typeof LEAVE_SPANS)[number];

const LEAVE_REQUEST_HINTS: Partial<
  Record<
    AttendanceLeaveType["statutoryKind"],
    "certified" | "childcare" | "menstrual" | "parental" | "sick"
  >
> = {
  childcare: "childcare",
  hospitalSick: "certified",
  menstrual: "menstrual",
  parental: "parental",
  pregnancyRest: "certified",
  sick: "sick",
};

const isWholeDayLeave = (leaveType?: AttendanceLeaveType) =>
  !!leaveType?.calendarLeave || leaveType?.statutoryKind === "childcare";

interface LeaveDialogProps {
  leaveCases: AttendanceLeaveCase[];
  leaveTypes: AttendanceLeaveType[];
  mutate: () => void;
  organizationSlug: string;
  shift?: AttendanceShift;
}

const LeaveDialog = ({
  leaveCases,
  leaveTypes,
  mutate,
  organizationSlug,
  shift,
}: LeaveDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const tAttendance = useTranslations("attendance");
  const tCommon = useTranslations("common");

  const leaveFormSchema = useLeaveFormSchema(leaveTypes);

  const [span, setSpan] = useState<LeaveSpan>(shift ? "partial" : "allDay");

  const tomorrow = dayjs().tz(STORE_TIMEZONE).add(1, "day").startOf("day");

  // 直接保存欄位給的日期：年份打到一半時轉成 ISO 再轉回來會差一天
  const [firstDay, setFirstDay] = useState<Dayjs | null>(tomorrow);
  const [lastDay, setLastDay] = useState<Dayjs | null>(tomorrow);

  const {
    control,
    formState: { errors, isSubmitted },
    handleSubmit,
    register,
    setValue,
  } = useForm<LeaveForm>({
    defaultValues: {
      endsAt: shift?.endsAt ?? tomorrow.add(1, "day").toISOString(),
      leaveCaseId: "",
      leaveTypeId: "",
      reason: "",
      startsAt: shift?.startsAt ?? tomorrow.toISOString(),
    },
    resolver: zodResolver(leaveFormSchema),
  });

  const [endsAt, leaveCaseId, leaveTypeId, startsAt] = useWatch({
    control,
    name: ["endsAt", "leaveCaseId", "leaveTypeId", "startsAt"],
  });

  const { data: { data: balances } = { data: [] } } = useSWR(
    `${attendancePath(organizationSlug, "me", "leave-balances")}?limit=${MAX_PAGE_SIZE}`,
    (url: string) => fetcher<AttendanceLeaveBalancePage>(url),
  );

  const leaveTypeGroups = useMemo(() => {
    const available = leaveTypes.filter(({ enabled }) => enabled);

    const matches = {
      general: ({ eventLeave, statutoryKind }: AttendanceLeaveType) =>
        !eventLeave && statutoryKind !== "custom",
      event: ({ eventLeave }: AttendanceLeaveType) => eventLeave,
      custom: ({ statutoryKind }: AttendanceLeaveType) =>
        statutoryKind === "custom",
    };

    return LEAVE_TYPE_GROUPS.map((group) => ({
      group,
      items: available
        .filter(matches[group])
        .sort(
          (first, second) =>
            statutoryLeaveKindValues.indexOf(first.statutoryKind) -
            statutoryLeaveKindValues.indexOf(second.statutoryKind),
        ),
    })).filter(({ items }) => items.length);
  }, [leaveTypes]);

  const leaveType = leaveTypes.find(({ id }) => id === leaveTypeId);

  const wholeDaysOnly = isWholeDayLeave(leaveType);
  const isAllDay = span === "allDay" || wholeDaysOnly;

  const needsLeaveCase = isChildLeave(leaveType?.statutoryKind);

  const leaveHint = leaveType && LEAVE_REQUEST_HINTS[leaveType.statutoryKind];

  const estimateReady =
    !!leaveTypeId &&
    !!startsAt &&
    !!endsAt &&
    new Date(endsAt) > new Date(startsAt) &&
    (!needsLeaveCase || !!leaveCaseId);

  const { data: estimate, error: estimateError } = useSWR(
    estimateReady
      ? `${attendancePath(organizationSlug, "org", "leaves/estimate")}?${new URLSearchParams(
          {
            endsAt,
            leaveTypeId,
            startsAt,
            ...(leaveCaseId ? { leaveCaseId } : {}),
          },
        )}`
      : null,
    (url: string) => fetcher<AttendanceLeaveEstimate>(url),
    {
      onError: () => undefined,
      revalidateOnFocus: false,
      shouldRetryOnError: false,
    },
  );

  const selectableLeaveCases = leaveCases.filter(
    (item) => item.leaveTypeId === leaveTypeId,
  );

  const date = (value: string) => format.dateTime(new Date(value), "dateTime");

  const balanceHint = format.list(
    balances
      .filter((balance) => balance.leaveTypeId === leaveTypeId)
      .map((balance) =>
        balance.endsAt
          ? tAttendance("leaveType.remainingUntil", {
              date: date(balance.endsAt),
              duration: formatLeaveDuration(
                tAttendance,
                balance.remainingMinutes,
                false,
              ),
            })
          : tAttendance("leaveType.remaining", {
              duration: formatLeaveDuration(
                tAttendance,
                balance.remainingMinutes,
                false,
              ),
            }),
      ),
    "enumeration",
  );

  const leaveCaseLabel = ({
    calendarLeave,
    endsAt,
    grantedMinutes,
    reference,
    startsAt,
    usedMinutes,
  }: AttendanceLeaveCase) =>
    [
      reference,
      `${date(startsAt)} – ${date(endsAt)}`,
      tAttendance("leaveType.remaining", {
        duration: formatLeaveDuration(
          tAttendance,
          Math.max(grantedMinutes - usedMinutes, 0),
          calendarLeave,
        ),
      }),
    ]
      .filter(Boolean)
      .join(tCommon("middleDot"));

  const setPeriod = (startsAt: string, endsAt: string) => {
    setValue("startsAt", startsAt, { shouldValidate: isSubmitted });
    setValue("endsAt", endsAt, { shouldValidate: isSubmitted });
  };

  const handleDaysChange = (first: Dayjs | null, last: Dayjs | null) => {
    const nextLast =
      first?.isValid() && last?.isValid() && first.isAfter(last, "day")
        ? first
        : last;

    setFirstDay(first);
    setLastDay(nextLast);
    setPeriod(
      first?.isValid() ? first.startOf("day").toISOString() : "",
      nextLast?.isValid()
        ? nextLast.startOf("day").add(1, "day").toISOString()
        : "",
    );
  };

  const setAllDayPeriod = () => {
    if (!startsAt) return;

    handleDaysChange(
      dayjs(startsAt).tz(STORE_TIMEZONE),
      dayjs(endsAt || startsAt)
        .subtract(endsAt ? 1 : 0, "millisecond")
        .tz(STORE_TIMEZONE),
    );
  };

  const handleSpanChange = (value: LeaveSpan | null) => {
    if (!value) return;

    setSpan(value);

    if (value === "allDay") setAllDayPeriod();
    else if (shift) setPeriod(shift.startsAt, shift.endsAt);
    else setValue("endsAt", "");
  };

  const handleLeaveTypeChange = (value: string) => {
    setValue("leaveTypeId", value, { shouldValidate: isSubmitted });
    setValue("leaveCaseId", "");

    if (
      span === "partial" &&
      isWholeDayLeave(leaveTypes.find(({ id }) => id === value))
    ) {
      setSpan("allDay");
      setAllDayPeriod();
    }
  };

  const handleStartsAtChange = (date: Dayjs | null) => {
    setValue("startsAt", date?.isValid() ? date.toISOString() : "", {
      shouldValidate: isSubmitted,
    });

    if (!date?.isValid() || !startsAt || !endsAt) return;

    const duration = dayjs(endsAt).diff(startsAt);

    // 年份打到一半時開始時間在幾百年前，差距不是請假長度
    if (
      duration > 0 &&
      dayjs(startsAt).year() >= 1000 &&
      !date.isBefore(endsAt)
    )
      setValue("endsAt", date.add(duration, "millisecond").toISOString(), {
        shouldValidate: isSubmitted,
      });
  };

  const onSubmitHandler = async ({ leaveCaseId, ...values }: LeaveForm) => {
    try {
      setDialog({ confirmLoading: true });

      await fetcher(attendancePath(organizationSlug, "org", "requests"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values,
          kind: "leave",
          ...(leaveCaseId ? { leaveCaseId } : {}),
        }),
      });

      enqueueSnackbar(
        tAttendance("requests.actions.submit.success", {
          name: leaveType
            ? getStatutoryLeaveName(tAttendance, leaveType)
            : tAttendance("kind.options.leave"),
          period: format.dateTimeRange(
            new Date(values.startsAt),
            new Date(values.endsAt),
            "dateTime",
          ),
        }),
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
    <FormBox id="attendance-leave-form" onSubmit={onSubmit}>
      <TextField
        error={!!errors.leaveTypeId}
        fullWidth
        helperText={errors.leaveTypeId?.message ?? balanceHint}
        label={tAttendance("leaveType.label")}
        onChange={(event) => handleLeaveTypeChange(event.target.value)}
        required
        select
        slotProps={{
          inputLabel: { shrink: true },
          select: {
            displayEmpty: true,
            renderValue: () =>
              leaveType ? (
                getStatutoryLeaveName(tAttendance, leaveType)
              ) : (
                <em>{tAttendance("leaveType.placeholder")}</em>
              ),
          },
        }}
        value={leaveTypeId}
      >
        <MenuItem disabled value="">
          <em>{tAttendance("leaveType.placeholder")}</em>
        </MenuItem>
        {leaveTypeGroups.flatMap(({ group, items }) => [
          <ListSubheader key={group}>
            {tAttendance(`leaveTypeGroups.${group}`)}
          </ListSubheader>,
          ...items.map((leaveType) => (
            <MenuItem key={leaveType.id} value={leaveType.id}>
              {getStatutoryLeaveName(tAttendance, leaveType)}
            </MenuItem>
          )),
        ])}
      </TextField>
      {leaveHint && (
        <Alert severity="info">
          {tAttendance(`leaveRequestHint.${leaveHint}`)}
        </Alert>
      )}
      {(needsLeaveCase || selectableLeaveCases.length > 0) && (
        <TextField
          error={!!errors.leaveCaseId}
          fullWidth
          helperText={errors.leaveCaseId?.message}
          label={tAttendance("leaveCase.label")}
          onChange={(event) =>
            setValue("leaveCaseId", event.target.value, {
              shouldValidate: isSubmitted,
            })
          }
          required={needsLeaveCase}
          select
          slotProps={{
            inputLabel: { shrink: true },
            select: {
              displayEmpty: true,
              renderValue: (selected) => {
                const leaveCase = leaveCases.find(({ id }) => id === selected);

                return leaveCase ? (
                  leaveCaseLabel(leaveCase)
                ) : (
                  <em>
                    {tAttendance(
                      needsLeaveCase
                        ? "leaveCase.placeholder"
                        : "leaveCase.new",
                    )}
                  </em>
                );
              },
            },
          }}
          value={leaveCaseId}
        >
          <MenuItem disabled={needsLeaveCase} value="">
            <em>
              {tAttendance(
                needsLeaveCase ? "leaveCase.placeholder" : "leaveCase.new",
              )}
            </em>
          </MenuItem>
          {selectableLeaveCases.map((leaveCase) => (
            <MenuItem key={leaveCase.id} value={leaveCase.id}>
              {leaveCaseLabel(leaveCase)}
            </MenuItem>
          ))}
        </TextField>
      )}
      {!wholeDaysOnly && (
        <ToggleButtonGroup
          exclusive
          fullWidth
          onChange={(_, value: LeaveSpan | null) => handleSpanChange(value)}
          size="small"
          value={span}
        >
          {LEAVE_SPANS.map((value) => (
            <ToggleButton key={value} value={value}>
              {tAttendance(`leaveSpan.${value}`)}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      )}
      {isAllDay ? (
        <>
          <DatePicker
            label={tAttendance("leaveSpan.from")}
            onChange={(date) => handleDaysChange(date, lastDay)}
            slotProps={{
              textField: {
                error: !!errors.startsAt,
                fullWidth: true,
                helperText: errors.startsAt?.message,
                required: true,
              },
            }}
            timezone={STORE_TIMEZONE}
            value={firstDay}
          />
          <DatePicker
            label={tAttendance("leaveSpan.to")}
            minDate={firstDay ?? undefined}
            onChange={(date) => {
              setLastDay(date);
              setValue(
                "endsAt",
                date?.isValid()
                  ? date.startOf("day").add(1, "day").toISOString()
                  : "",
                { shouldValidate: isSubmitted },
              );
            }}
            slotProps={{
              textField: {
                error: !!errors.endsAt,
                fullWidth: true,
                helperText: errors.endsAt?.message,
                required: true,
              },
            }}
            timezone={STORE_TIMEZONE}
            value={lastDay}
          />
        </>
      ) : (
        <>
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
        </>
      )}
      {estimate && (
        <Typography>
          {tAttendance("leaveEstimate", {
            duration: formatLeaveDuration(
              tAttendance,
              estimate.minutes,
              estimate.calendarLeave,
            ),
          })}
        </Typography>
      )}
      {estimateError && (
        <Alert severity="warning">{getErrorMessage(estimateError)}</Alert>
      )}
      <TextField
        error={!!errors.reason}
        fullWidth
        helperText={errors.reason?.message}
        label={tAttendance("reason.label")}
        minRows={3}
        multiline
        placeholder={tAttendance("reason.placeholder")}
        required
        {...register("reason")}
      />
    </FormBox>
  );
};

export default LeaveDialog;
