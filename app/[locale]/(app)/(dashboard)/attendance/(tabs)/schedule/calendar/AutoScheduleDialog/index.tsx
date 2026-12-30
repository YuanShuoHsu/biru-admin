"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type SyntheticEvent, useState } from "react";
import useSWR from "swr";

import FormBox from "@/components/FormBox";

import { STORE_TIMEZONE } from "@/constants/timezone";

import {
  Alert,
  Button,
  LinearProgress,
  List,
  ListItem,
  ListItemText,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  AttendanceGeneratedDrafts,
  RemindAttendanceAvailability,
} from "@/types/attendance";

import { attendancePath } from "@/utils/attendance";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

const DraftList = styled(List)({
  maxHeight: 240,
  overflowY: "auto",
});

interface AutoScheduleDialogProps {
  employeeLabel: (employeeId: string, name: string) => string;
  onGenerated: (result: AttendanceGeneratedDrafts) => void;
  organizationSlug: string;
  week: string;
}

const AutoScheduleDialog = ({
  employeeLabel,
  onGenerated,
  organizationSlug,
  week,
}: AutoScheduleDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const tAttendance = useTranslations("attendance");
  const tCommon = useTranslations("common");

  const [reminder, setReminder] = useState<"idle" | "sending" | "sent">("idle");

  const path = attendancePath(organizationSlug, "org", "shift-drafts/generate");

  const generate = (dryRun: boolean) =>
    fetcher<AttendanceGeneratedDrafts>(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dryRun, week }),
    });

  const {
    data: preview,
    error,
    isLoading,
    mutate,
  } = useSWR([path, week], () => generate(true), {
    onError: () => undefined,
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  });

  const formatDate = (date: dayjs.Dayjs) =>
    format.dateTime(date.toDate(), "date", { timeZone: STORE_TIMEZONE });

  const formatPeriod = (startsAt: string, endsAt: string) =>
    `${format.dateTime(new Date(startsAt), "shift", {
      timeZone: STORE_TIMEZONE,
    })} – ${format.dateTime(new Date(endsAt), "time", {
      timeZone: STORE_TIMEZONE,
    })}`;

  const weekStart = dayjs.tz(week, STORE_TIMEZONE);

  const handleRemind = async (employeeIds: string[]) => {
    setReminder("sending");

    try {
      const reminded = await fetcher<{ id: string }[]>(
        attendancePath(organizationSlug, "org", "availability/remind"),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            employeeIds,
          } satisfies RemindAttendanceAvailability),
        },
      );

      enqueueSnackbar(
        tAttendance("autoSchedule.reminded", { count: reminded.length }),
        { variant: reminded.length ? "success" : "info" },
      );

      setReminder("sent");
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      setReminder("idle");
    }
  };

  const onSubmit = async (event: SyntheticEvent) => {
    event.preventDefault();

    setDialog({ confirmLoading: true });

    try {
      const result = await generate(false);

      closeDialog();

      onGenerated(result);
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      setDialog({ confirmLoading: false });

      mutate();
    }
  };

  return (
    <FormBox id="attendance-auto-schedule-form" onSubmit={onSubmit}>
      <Typography>
        {tAttendance("autoSchedule.hint", {
          range: `${formatDate(weekStart)} – ${formatDate(weekStart.add(6, "day"))}`,
        })}
      </Typography>
      {isLoading && <LinearProgress />}
      {error && <Alert severity="error">{getErrorMessage(error)}</Alert>}
      {preview && preview.withoutAvailability.length > 0 && (
        <Alert
          action={
            <Button
              color="inherit"
              disabled={reminder === "sent"}
              loading={reminder === "sending"}
              onClick={() =>
                handleRemind(
                  preview.withoutAvailability.map(
                    ({ employeeId }) => employeeId,
                  ),
                )
              }
              size="small"
            >
              {tAttendance(
                reminder === "sent"
                  ? "autoSchedule.remindSent"
                  : "autoSchedule.remind",
              )}
            </Button>
          }
          severity="warning"
        >
          {tAttendance("autoSchedule.withoutAvailability", {
            count: preview.withoutAvailability.length,
            names: format.list(
              preview.withoutAvailability.map(({ employeeId, employeeName }) =>
                employeeLabel(employeeId, employeeName),
              ),
              "enumeration",
            ),
          })}
        </Alert>
      )}
      {preview && !preview.created.length && !preview.shortStaffed.length && (
        <Typography>{tAttendance("autoSchedule.empty")}</Typography>
      )}
      {preview && preview.created.length > 0 && (
        <>
          <Typography>
            {tAttendance("autoSchedule.created", {
              count: preview.created.length,
            })}
          </Typography>
          <DraftList dense disablePadding>
            {preview.created.map(
              ({ employeeId, employeeName, endsAt, startsAt, teamName }) => (
                <ListItem disableGutters key={`${employeeId}-${startsAt}`}>
                  <ListItemText
                    primary={[
                      employeeLabel(employeeId, employeeName),
                      ...(teamName ? [teamName] : []),
                    ].join(tCommon("middleDot"))}
                    secondary={formatPeriod(startsAt, endsAt)}
                  />
                </ListItem>
              ),
            )}
          </DraftList>
        </>
      )}
      {preview && preview.shortStaffed.length > 0 && (
        <>
          <Alert severity="warning">
            {tAttendance("autoSchedule.shortStaffed", {
              count: preview.shortStaffed.length,
            })}
          </Alert>
          <DraftList dense disablePadding>
            {preview.shortStaffed.map(
              ({ endsAt, startsAt, teamId, teamName }, index) => (
                <ListItem
                  disableGutters
                  key={`${teamId}-${startsAt}-${endsAt}-${index}`}
                >
                  <ListItemText
                    primary={teamName ?? tAttendance("noTeam")}
                    secondary={formatPeriod(startsAt, endsAt)}
                  />
                </ListItem>
              ),
            )}
          </DraftList>
        </>
      )}
    </FormBox>
  );
};

export default AutoScheduleDialog;
