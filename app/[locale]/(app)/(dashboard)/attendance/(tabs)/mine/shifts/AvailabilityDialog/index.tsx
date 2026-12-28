"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import type { KeyedMutator } from "swr";

import {
  type AvailabilityForm,
  exceptionDateRange,
  useAvailabilityFormSchema,
} from "./definitions";

import FormBox from "@/components/FormBox";
import OpeningHoursField from "@/components/OpeningHoursField";

import { AVAILABILITY_EXCEPTIONS_MAX } from "@/constants/attendance";
import { STORE_TIMEZONE } from "@/constants/timezone";

import { zodResolver } from "@hookform/resolvers/zod";

import { Add, DeleteOutlined } from "@mui/icons-material";
import {
  Button,
  FormControlLabel,
  FormHelperText,
  IconButton,
  Stack,
  Switch,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { TimePicker } from "@mui/x-date-pickers/TimePicker";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  AttendanceAvailability,
  SaveAttendanceAvailabilityDto,
} from "@/types/attendance";

import {
  attendancePath,
  toAvailabilityEndTime,
  toAvailabilityHours,
  toWeeklyAvailability,
} from "@/utils/attendance";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";
import { toTimeDayjs } from "@/utils/openingHours";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

const ExceptionStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
}));

const RowStack = styled(Stack)(({ theme }) => ({
  alignItems: "flex-start",
  gap: theme.spacing(1),
}));

const StyledIconButton = styled(IconButton)(({ theme }) => ({
  marginTop: theme.spacing(1),
}));

const EMPTY_EXCEPTION: AvailabilityForm["exceptions"][number] = {
  date: "",
  endTime: "",
  startTime: "",
  unavailable: true,
};

interface AvailabilityDialogProps {
  availability: AttendanceAvailability;
  mutate: KeyedMutator<AttendanceAvailability>;
  organizationSlug: string;
}

const AvailabilityDialog = ({
  availability,
  mutate,
  organizationSlug,
}: AvailabilityDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tAttendance = useTranslations("attendance");

  const availabilityFormSchema = useAvailabilityFormSchema();

  const {
    control,
    formState: { errors, isSubmitted },
    handleSubmit,
    setValue,
    trigger,
  } = useForm<AvailabilityForm>({
    defaultValues: {
      exceptions: availability.exceptions.map(
        ({ date, endTime, startTime }) => ({
          date,
          endTime: endTime ?? "",
          startTime: startTime ?? "",
          unavailable: !startTime,
        }),
      ),
      weekly: toAvailabilityHours(availability.weekly),
    },
    resolver: zodResolver(availabilityFormSchema),
  });

  const { append, fields, remove } = useFieldArray({
    control,
    name: "exceptions",
  });

  const [exceptions, weekly] = useWatch({
    control,
    name: ["exceptions", "weekly"],
  });

  const { maxDate, minDate } = exceptionDateRange();

  const handleExceptionChange = (
    index: number,
    changes: Partial<AvailabilityForm["exceptions"][number]>,
  ) => {
    setValue(`exceptions.${index}`, { ...exceptions[index], ...changes });

    if (isSubmitted) trigger("exceptions");
  };

  const onSubmitHandler = async (values: AvailabilityForm) => {
    try {
      setDialog({ confirmLoading: true });

      const saved = await fetcher<AttendanceAvailability>(
        attendancePath(organizationSlug, "me", "availability"),
        {
          body: JSON.stringify({
            exceptions: values.exceptions.map(
              ({ date, endTime, startTime, unavailable }) => ({
                date,
                endTime: unavailable ? null : endTime,
                startTime: unavailable ? null : startTime,
              }),
            ),
            weekly: toWeeklyAvailability(values.weekly),
          } satisfies SaveAttendanceAvailabilityDto),
          headers: { "Content-Type": "application/json" },
          method: "PUT",
        },
      );

      enqueueSnackbar(tAttendance("availability.updated"), {
        variant: "success",
      });

      closeDialog();

      mutate(saved, { revalidate: false });
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      setDialog({ confirmLoading: false });
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  const timeField = (index: number, name: "endTime" | "startTime") => {
    const error = errors.exceptions?.[index]?.[name];

    return (
      <TimePicker
        ampm={false}
        format="HH:mm"
        label={tAttendance(name === "startTime" ? "startsAt" : "endsAt")}
        onChange={(value) => {
          const time = value?.isValid() ? value.format("HH:mm") : "";

          handleExceptionChange(index, {
            [name]: name === "endTime" ? toAvailabilityEndTime(time) : time,
          });
        }}
        slotProps={{
          textField: {
            error: !!error,
            fullWidth: true,
            helperText: error?.message,
            required: true,
          },
        }}
        value={toTimeDayjs(exceptions[index]?.[name] ?? "")}
      />
    );
  };

  return (
    <FormBox id="attendance-availability-form" onSubmit={onSubmit}>
      <OpeningHoursField
        error={!!errors.weekly}
        fullWidth
        label={tAttendance("availability.weekly")}
        onChange={(value) =>
          setValue("weekly", value, { shouldValidate: isSubmitted })
        }
        value={weekly}
      />
      <FormHelperText error={!!errors.weekly}>
        {errors.weekly?.message ?? tAttendance("availability.weeklyHelperText")}
      </FormHelperText>
      <Typography variant="subtitle2">
        {tAttendance("availability.exceptions")}
      </Typography>
      <FormHelperText>
        {tAttendance("availability.exceptionsHelperText")}
      </FormHelperText>
      {fields.map(({ id }, index) => {
        const { date = "", unavailable = true } = exceptions[index] ?? {};
        const dateError = errors.exceptions?.[index]?.date;

        return (
          <ExceptionStack key={id}>
            <RowStack direction="row">
              <DatePicker
                label={tAttendance("availability.date")}
                maxDate={maxDate}
                minDate={minDate}
                onChange={(value) =>
                  handleExceptionChange(index, {
                    date: value?.isValid() ? value.format("YYYY-MM-DD") : "",
                  })
                }
                slotProps={{
                  textField: {
                    error: !!dateError,
                    fullWidth: true,
                    helperText: dateError?.message,
                    required: true,
                  },
                }}
                timezone={STORE_TIMEZONE}
                value={date ? dayjs.tz(date, STORE_TIMEZONE) : null}
              />
              <StyledIconButton
                aria-label={tAttendance("availability.actions.removeException")}
                color="error"
                onClick={() => remove(index)}
                size="small"
              >
                <DeleteOutlined fontSize="small" />
              </StyledIconButton>
            </RowStack>
            <FormControlLabel
              control={
                <Switch
                  checked={unavailable}
                  onChange={(_event, checked) =>
                    handleExceptionChange(index, { unavailable: checked })
                  }
                />
              }
              label={tAttendance("availability.unavailable")}
            />
            {!unavailable && (
              <RowStack direction="row">
                {timeField(index, "startTime")}
                {timeField(index, "endTime")}
              </RowStack>
            )}
          </ExceptionStack>
        );
      })}
      <Button
        disabled={fields.length >= AVAILABILITY_EXCEPTIONS_MAX}
        onClick={() => append(EMPTY_EXCEPTION)}
        startIcon={<Add />}
        variant="outlined"
      >
        {tAttendance("availability.actions.addException")}
      </Button>
    </FormBox>
  );
};

export default AvailabilityDialog;
