"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";
import useSWR from "swr";

import { type SubstituteForm, useSubstituteFormSchema } from "./definitions";

import FormBox from "@/components/FormBox";

import { STORE_TIMEZONE } from "@/constants/timezone";

import { zodResolver } from "@hookform/resolvers/zod";

import { LinearProgress, MenuItem, TextField, Typography } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  AttendanceHolidaySubstitute,
  AttendanceHolidaySubstituteCandidates,
} from "@/types/attendance";

import { attendancePath, formatScheduledShift } from "@/utils/attendance";
import { fetcher } from "@/utils/fetcher";
import { getErrorMessage } from "@/utils/errors";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

interface SubstituteDialogProps {
  mutate: () => void;
  organizationSlug: string;
  row: AttendanceHolidaySubstitute;
}

const SubstituteDialog = ({
  mutate,
  organizationSlug,
  row,
}: SubstituteDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const tAttendance = useTranslations("attendance");

  const substituteFormSchema = useSubstituteFormSchema();

  const holiday = dayjs.tz(row.holidayDate, STORE_TIMEZONE);
  const today = dayjs().tz(STORE_TIMEZONE).startOf("day");
  const earliestSuggestion = holiday.isAfter(today) ? holiday : today;

  const {
    data: candidates,
    error,
    isLoading,
  } = useSWR(
    `${attendancePath(organizationSlug, "org", "holiday-substitutes/candidate-shifts")}?${new URLSearchParams({ employeeId: row.employeeId, holidayDate: row.holidayDate })}`,
    (url: string) => fetcher<AttendanceHolidaySubstituteCandidates>(url),
    { onError: () => undefined },
  );

  const options = candidates?.data ?? [];

  const nearestShiftId = (
    options.find(
      (shift) => !dayjs(shift.startsAt).isBefore(earliestSuggestion),
    ) ?? options.at(-1)
  )?.id;

  const {
    control,
    formState: { errors, isSubmitted },
    handleSubmit,
    setValue,
  } = useForm<SubstituteForm>({
    defaultValues: { shiftId: "" },
    resetOptions: { keepDirtyValues: true },
    resolver: zodResolver(substituteFormSchema),
    values: { shiftId: nearestShiftId ?? "" },
  });

  const shiftId = useWatch({ control, name: "shiftId" });

  const onSubmitHandler = async (values: SubstituteForm) => {
    try {
      setDialog({ confirmLoading: true });

      await fetcher(
        attendancePath(organizationSlug, "org", "holiday-substitutes"),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            employeeId: row.employeeId,
            holidayDate: row.holidayDate,
            shiftId: values.shiftId,
          }),
        },
      );

      enqueueSnackbar(
        tAttendance("holidaySubstitutes.substituteDesignated", {
          holiday: row.holidayName,
          name: row.employeeName,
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
    <FormBox id="attendance-holiday-substitute-form" onSubmit={onSubmit}>
      <TextField
        fullWidth
        label={tAttendance("employee")}
        slotProps={{ input: { readOnly: true } }}
        value={row.employeeName}
      />
      <TextField
        error={!!errors.shiftId}
        fullWidth
        helperText={
          errors.shiftId?.message ??
          (candidates && !options.length
            ? tAttendance("holidaySubstitutes.noWorkdayShifts", {
                date: format.dateTime(
                  dayjs.tz(candidates.searchUntil, STORE_TIMEZONE).toDate(),
                  "date",
                ),
              })
            : undefined)
        }
        label={tAttendance("holidaySubstitutes.substituteShift")}
        onChange={(event) =>
          setValue("shiftId", event.target.value, {
            shouldDirty: true,
            shouldValidate: isSubmitted,
          })
        }
        required
        select
        value={shiftId}
      >
        {options.map((shift) => (
          <MenuItem key={shift.id} value={shift.id}>
            {formatScheduledShift(format, shift)}
          </MenuItem>
        ))}
      </TextField>
      {isLoading && <LinearProgress />}
      {error && <Typography color="error">{getErrorMessage(error)}</Typography>}
    </FormBox>
  );
};

export default SubstituteDialog;
