"use client";

import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm } from "react-hook-form";

import { type ReleaseForm, useReleaseFormSchema } from "./definitions";

import FormBox from "@/components/FormBox";

import { zodResolver } from "@hookform/resolvers/zod";

import { Alert, TextField, Typography } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { AttendanceShift } from "@/types/attendance";

import { attendancePath, formatScheduledShift } from "@/utils/attendance";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

interface ReleaseDialogProps {
  mutate: () => void;
  organizationSlug: string;
  shift: AttendanceShift;
}

const ReleaseDialog = ({
  mutate,
  organizationSlug,
  shift,
}: ReleaseDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const tAttendance = useTranslations("attendance");

  const releaseFormSchema = useReleaseFormSchema();

  const {
    formState: { errors },
    handleSubmit,
    register,
  } = useForm<ReleaseForm>({
    defaultValues: { reason: "" },
    resolver: zodResolver(releaseFormSchema),
  });

  const period = formatScheduledShift(format, shift);

  const onSubmitHandler = async ({ reason }: ReleaseForm) => {
    try {
      setDialog({ confirmLoading: true });

      await fetcher(attendancePath(organizationSlug, "org", "shift-releases"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason, shiftId: shift.id }),
      });

      enqueueSnackbar(
        tAttendance("requests.actions.submit.success", {
          name: tAttendance("kind.options.release"),
          period,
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
    <FormBox id="attendance-release-form" onSubmit={onSubmit}>
      <Typography>{period}</Typography>
      <Alert severity="info">{tAttendance("release.hint")}</Alert>
      <TextField
        error={!!errors.reason}
        fullWidth
        helperText={errors.reason?.message}
        label={tAttendance("reason.label")}
        minRows={3}
        multiline
        required
        {...register("reason")}
      />
    </FormBox>
  );
};

export default ReleaseDialog;
