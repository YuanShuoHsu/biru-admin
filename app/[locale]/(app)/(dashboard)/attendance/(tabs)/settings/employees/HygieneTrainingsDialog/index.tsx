"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent, useState } from "react";
import { type DefaultValues, useForm, useWatch } from "react-hook-form";
import useSWR from "swr";

import FoodHygieneRecords from "../FoodHygieneRecords";
import {
  type HygieneTrainingForm,
  MAX_TRAINING_HOURS,
  TRAINING_HOURS_STEP,
  useHygieneTrainingFormSchema,
} from "./definitions";

import FormBox from "@/components/FormBox";
import NumberSpinner from "@/components/NumberSpinner";

import { STORE_TIMEZONE } from "@/constants/timezone";

import { zodResolver } from "@hookform/resolvers/zod";

import {
  Alert,
  AlertTitle,
  LinearProgress,
  MenuItem,
  TextField,
  Typography,
} from "@mui/material";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { hygieneTrainingCategoryValues } from "@/types/api";
import type { AttendanceHygieneTrainings } from "@/types/attendance";

import { attendancePath } from "@/utils/attendance";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

const DEFAULT_VALUES: DefaultValues<HygieneTrainingForm> = {
  category: undefined,
  course: "",
  hours: 3,
  provider: "",
  trainedOn: "",
};

interface HygieneTrainingsDialogProps {
  employee: { id: string; name: string };
  mutate: () => void;
  organizationSlug: string;
}

const HygieneTrainingsDialog = ({
  employee,
  mutate,
  organizationSlug,
}: HygieneTrainingsDialogProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const [editingId, setEditingId] = useState<string>();

  const format = useFormatter();

  const tAttendance = useTranslations("attendance");
  const tCommon = useTranslations("common");

  const hygieneTrainingFormSchema = useHygieneTrainingFormSchema();

  const base = attendancePath(
    organizationSlug,
    "org",
    `employees/${employee.id}/hygiene-trainings`,
  );

  const {
    data: { data: trainings, missedYears } = { data: [], missedYears: [] },
    error,
    isLoading,
    mutate: mutateTrainings,
  } = useSWR(base, (url: string) => fetcher<AttendanceHygieneTrainings>(url), {
    onError: () => undefined,
  });

  const {
    control,
    formState: { errors, isSubmitted },
    handleSubmit,
    register,
    reset,
    setValue,
  } = useForm<HygieneTrainingForm>({
    defaultValues: DEFAULT_VALUES,
    resolver: zodResolver(hygieneTrainingFormSchema),
  });

  const [category, course, hours, provider, trainedOn] = useWatch({
    control,
    name: ["category", "course", "hours", "provider", "trainedOn"],
  });

  const duration = (minutes: number) =>
    tAttendance("duration.hours", { hours: minutes / 60 });

  const refresh = () => {
    mutateTrainings();
    mutate();
  };

  const edit = (id?: string) => {
    const training = trainings.find((item) => item.id === id);

    setEditingId(training?.id);

    reset(
      training
        ? {
            category: training.category,
            course: training.course,
            hours: training.minutes / 60,
            provider: training.provider,
            trainedOn: training.trainedOn,
          }
        : DEFAULT_VALUES,
    );

    setDialog({
      confirmText: tAttendance(
        training ? "save" : "hygieneTrainings.actions.create",
      ),
    });
  };

  const handleVoid = async (id: string) => {
    try {
      await fetcher(
        attendancePath(organizationSlug, "org", `hygiene-trainings/${id}/void`),
        { method: "POST" },
      );

      if (id === editingId) edit();

      enqueueSnackbar(
        tAttendance("hygieneTrainings.voided", { name: employee.name }),
        { variant: "success" },
      );
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    }

    refresh();
  };

  const onSubmitHandler = async ({ hours, ...values }: HygieneTrainingForm) => {
    try {
      setDialog({ confirmLoading: true });

      await fetcher(
        editingId
          ? attendancePath(
              organizationSlug,
              "org",
              `hygiene-trainings/${editingId}`,
            )
          : base,
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...values, minutes: hours * 60 }),
        },
      );

      enqueueSnackbar(
        tAttendance(
          editingId ? "hygieneTrainings.updated" : "hygieneTrainings.created",
          { name: employee.name },
        ),
        { variant: "success" },
      );

      edit();

      refresh();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    }

    setDialog({ confirmLoading: false });
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id="attendance-hygiene-training-form" onSubmit={onSubmit}>
      <Alert severity="info">{tAttendance("hygieneTrainings.hint")}</Alert>
      {isLoading && <LinearProgress />}
      {error && <Typography color="error">{getErrorMessage(error)}</Typography>}
      {missedYears.length > 0 && (
        <Alert severity="warning">
          <AlertTitle>{tAttendance("hygieneTrainings.missedYears")}</AlertTitle>
          {missedYears.map(({ from, minutes, to }) => (
            <Typography key={from} variant="body2">
              {format.dateTimeRange(new Date(from), new Date(to), "date")}
              {tCommon("middleDot")}
              {duration(minutes)}
            </Typography>
          ))}
        </Alert>
      )}
      <FoodHygieneRecords
        editingId={editingId}
        onEdit={edit}
        onVoid={handleVoid}
        records={trainings.map(
          ({
            category,
            course,
            id,
            minutes,
            provider,
            trainedOn,
            voidedAt,
          }) => ({
            id,
            primary: `${format.dateTime(new Date(trainedOn), "date")}${tCommon("middleDot")}${tAttendance(`hygieneTrainings.category.options.${category}`)}${tCommon("middleDot")}${duration(minutes)}`,
            secondary: `${course}${tCommon("middleDot")}${provider}`,
            voidedAt,
          }),
        )}
      />
      <TextField
        error={!!errors.category}
        fullWidth
        helperText={errors.category?.message}
        label={tAttendance("hygieneTrainings.category.label")}
        required
        select
        value={category ?? ""}
        {...register("category")}
      >
        {hygieneTrainingCategoryValues.map((value) => (
          <MenuItem key={value} value={value}>
            {tAttendance(`hygieneTrainings.category.options.${value}`)}
          </MenuItem>
        ))}
      </TextField>
      <DatePicker
        disableFuture
        label={tAttendance("hygieneTrainings.trainedOn")}
        onChange={(value) =>
          setValue(
            "trainedOn",
            value?.isValid() ? value.format("YYYY-MM-DD") : "",
            { shouldValidate: isSubmitted },
          )
        }
        slotProps={{
          textField: {
            error: !!errors.trainedOn,
            fullWidth: true,
            helperText: errors.trainedOn?.message,
            required: true,
          },
        }}
        timezone={STORE_TIMEZONE}
        value={trainedOn ? dayjs.tz(trainedOn, STORE_TIMEZONE) : null}
      />
      <NumberSpinner
        error={!!errors.hours}
        fullWidth
        helperText={errors.hours?.message}
        label={tAttendance("hygieneTrainings.hours")}
        max={MAX_TRAINING_HOURS}
        min={TRAINING_HOURS_STEP}
        onValueChange={(value) =>
          setValue("hours", value ?? 0, { shouldValidate: isSubmitted })
        }
        step={TRAINING_HOURS_STEP}
        value={hours}
      />
      <TextField
        error={!!errors.course}
        fullWidth
        helperText={errors.course?.message}
        label={tAttendance("hygieneTrainings.course")}
        required
        slotProps={{
          htmlInput: { maxLength: 100 },
          inputLabel: { shrink: !!course },
        }}
        {...register("course")}
      />
      <TextField
        error={!!errors.provider}
        fullWidth
        helperText={
          errors.provider?.message ??
          tAttendance("hygieneTrainings.providerHint")
        }
        label={tAttendance("hygieneTrainings.provider")}
        required
        slotProps={{
          htmlInput: { maxLength: 100 },
          inputLabel: { shrink: !!provider },
        }}
        {...register("provider")}
      />
    </FormBox>
  );
};

export default HygieneTrainingsDialog;
