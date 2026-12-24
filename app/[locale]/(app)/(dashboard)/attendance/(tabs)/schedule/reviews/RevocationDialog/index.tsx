"use client";

import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm } from "react-hook-form";

import { type RevocationForm, useRevocationFormSchema } from "./definitions";

import FormBox from "@/components/FormBox";

import { zodResolver } from "@hookform/resolvers/zod";

import { DialogContentText, TextField, Typography } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { AttendanceRequest } from "@/types/attendance";

import { attendancePath } from "@/utils/attendance";
import { fetcher } from "@/utils/fetcher";
import { getErrorMessage } from "@/utils/errors";

interface RevocationDialogProps {
  mutate: () => void;
  organizationSlug: string;
  request: AttendanceRequest;
}

const RevocationDialog = ({
  mutate,
  organizationSlug,
  request,
}: RevocationDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const tAttendance = useTranslations("attendance");

  const revocationFormSchema = useRevocationFormSchema();

  const {
    formState: { errors },
    handleSubmit,
    register,
  } = useForm<RevocationForm>({
    defaultValues: { reason: "" },
    resolver: zodResolver(revocationFormSchema),
  });

  const date = (value: string) => format.dateTime(new Date(value), "dateTime");

  const onSubmitHandler = async ({ reason }: RevocationForm) => {
    try {
      setDialog({ confirmLoading: true });

      await fetcher(
        attendancePath(
          organizationSlug,
          "org",
          `requests/${request.id}/revocation`,
        ),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason }),
        },
      );

      enqueueSnackbar(
        tAttendance("reviews.revocationRequested", {
          employee: request.employeeName,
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
    <FormBox id="attendance-revocation-form" onSubmit={onSubmit}>
      <Typography>
        {request.employeeName} · {date(request.startsAt)} –{" "}
        {date(request.endsAt)}
      </Typography>
      <DialogContentText>{tAttendance("revocationHint")}</DialogContentText>
      <TextField
        error={!!errors.reason}
        fullWidth
        helperText={errors.reason?.message}
        label={tAttendance("revocationReason")}
        minRows={3}
        multiline
        required
        {...register("reason")}
      />
    </FormBox>
  );
};

export default RevocationDialog;
