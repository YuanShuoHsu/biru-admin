"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import useSWR from "swr";

import FoodHygieneRecords from "../FoodHygieneRecords";
import { type HealthCheckForm, useHealthCheckFormSchema } from "./definitions";

import FormBox from "@/components/FormBox";

import { STORE_TIMEZONE } from "@/constants/timezone";

import { zodResolver } from "@hookform/resolvers/zod";

import { Alert, LinearProgress, Typography } from "@mui/material";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { AttendanceHealthCheck } from "@/types/attendance";

import { attendancePath } from "@/utils/attendance";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

interface HealthChecksDialogProps {
  employee: { id: string; name: string };
  mutate: () => void;
  organizationSlug: string;
}

const HealthChecksDialog = ({
  employee,
  mutate,
  organizationSlug,
}: HealthChecksDialogProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const [editingId, setEditingId] = useState<string>();

  const format = useFormatter();

  const tAttendance = useTranslations("attendance");

  const healthCheckFormSchema = useHealthCheckFormSchema();

  const base = attendancePath(
    organizationSlug,
    "org",
    `employees/${employee.id}/health-checks`,
  );

  const {
    data: healthChecks = [],
    error,
    isLoading,
    mutate: mutateHealthChecks,
  } = useSWR(base, (url: string) => fetcher<AttendanceHealthCheck[]>(url), {
    onError: () => undefined,
  });

  const {
    control,
    formState: { errors, isSubmitted },
    handleSubmit,
    reset,
    setValue,
  } = useForm<HealthCheckForm>({
    defaultValues: { checkedOn: "" },
    resolver: zodResolver(healthCheckFormSchema),
  });

  const checkedOn = useWatch({ control, name: "checkedOn" });

  const refresh = () => {
    mutateHealthChecks();
    mutate();
  };

  const edit = (id?: string) => {
    setEditingId(id);

    reset({
      checkedOn: healthChecks.find((check) => check.id === id)?.checkedOn ?? "",
    });

    setDialog({
      confirmText: tAttendance(id ? "save" : "healthChecks.actions.create"),
    });
  };

  const handleVoid = async (id: string) => {
    try {
      await fetcher(
        attendancePath(organizationSlug, "org", `health-checks/${id}/void`),
        { method: "POST" },
      );

      if (id === editingId) edit();

      enqueueSnackbar(
        tAttendance("healthChecks.voided", { name: employee.name }),
        { variant: "success" },
      );
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    }

    refresh();
  };

  const onSubmitHandler = async (values: HealthCheckForm) => {
    try {
      setDialog({ confirmLoading: true });

      await fetcher(
        editingId
          ? attendancePath(
              organizationSlug,
              "org",
              `health-checks/${editingId}`,
            )
          : base,
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(values),
        },
      );

      enqueueSnackbar(
        tAttendance(
          editingId ? "healthChecks.updated" : "healthChecks.created",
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
    <FormBox id="attendance-health-check-form" onSubmit={onSubmit}>
      <Alert severity="info">{tAttendance("healthChecks.hint")}</Alert>
      {isLoading && <LinearProgress />}
      {error && <Typography color="error">{getErrorMessage(error)}</Typography>}
      <FoodHygieneRecords
        editingId={editingId}
        onEdit={edit}
        onVoid={handleVoid}
        records={healthChecks.map(({ checkedOn, id, voidedAt }) => ({
          id,
          primary: format.dateTime(new Date(checkedOn), "date"),
          voidedAt,
        }))}
      />
      <DatePicker
        disableFuture
        label={tAttendance("healthChecks.checkedOn")}
        onChange={(value) =>
          setValue(
            "checkedOn",
            value?.isValid() ? value.format("YYYY-MM-DD") : "",
            { shouldValidate: isSubmitted },
          )
        }
        slotProps={{
          textField: {
            error: !!errors.checkedOn,
            fullWidth: true,
            helperText: errors.checkedOn?.message,
            required: true,
          },
        }}
        timezone={STORE_TIMEZONE}
        value={checkedOn ? dayjs.tz(checkedOn, STORE_TIMEZONE) : null}
      />
    </FormBox>
  );
};

export default HealthChecksDialog;
