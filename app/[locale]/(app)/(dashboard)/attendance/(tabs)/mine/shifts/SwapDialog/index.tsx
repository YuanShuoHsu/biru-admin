"use client";

import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";
import useSWR from "swr";

import { type SwapForm, useSwapFormSchema } from "./definitions";

import ErrorAlert from "@/components/ErrorAlert";
import FormBox from "@/components/FormBox";

import { zodResolver } from "@hookform/resolvers/zod";

import {
  Alert,
  LinearProgress,
  MenuItem,
  TextField,
  Typography,
} from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  AttendanceShift,
  AttendanceSwapCandidate,
} from "@/types/attendance";

import { attendancePath, formatScheduledShift } from "@/utils/attendance";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

interface SwapDialogProps {
  mutate: () => void;
  organizationSlug: string;
  shift: AttendanceShift;
}

const SwapDialog = ({ mutate, organizationSlug, shift }: SwapDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const tAttendance = useTranslations("attendance");
  const tCommon = useTranslations("common");

  const swapFormSchema = useSwapFormSchema();

  const {
    data: candidates,
    error,
    mutate: mutateCandidates,
  } = useSWR(
    `${attendancePath(organizationSlug, "me", "swap-candidates")}?${new URLSearchParams({ shiftId: shift.id })}`,
    (url: string) => fetcher<AttendanceSwapCandidate[]>(url),
  );

  const {
    control,
    formState: { errors },
    handleSubmit,
    register,
  } = useForm<SwapForm>({
    defaultValues: { counterpartShiftId: "", reason: "" },
    resolver: zodResolver(swapFormSchema),
  });

  const counterpartShiftId = useWatch({ control, name: "counterpartShiftId" });

  const period = formatScheduledShift(format, shift);

  const onSubmitHandler = async (values: SwapForm) => {
    try {
      setDialog({ confirmLoading: true });

      await fetcher(attendancePath(organizationSlug, "org", "shift-swaps"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, shiftId: shift.id }),
      });

      enqueueSnackbar(
        tAttendance("requests.actions.submit.success", {
          name: tAttendance("kind.options.swap"),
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
    <FormBox id="attendance-swap-form" onSubmit={onSubmit}>
      <Typography>{period}</Typography>
      <Alert severity="info">{tAttendance("swap.hint")}</Alert>
      {error ? (
        <ErrorAlert onRetry={() => mutateCandidates()} />
      ) : candidates ? (
        <TextField
          disabled={!candidates.length}
          error={!!errors.counterpartShiftId}
          fullWidth
          helperText={
            errors.counterpartShiftId?.message ??
            (!candidates.length && tAttendance("swap.noCandidates"))
          }
          label={tAttendance("swap.candidate")}
          required
          select
          value={counterpartShiftId}
          {...register("counterpartShiftId")}
        >
          {candidates.map(
            ({ employeeName, endsAt, id, startsAt, teamName }) => (
              <MenuItem key={id} value={id}>
                {[
                  formatScheduledShift(format, { endsAt, startsAt }),
                  employeeName,
                  ...(teamName ? [teamName] : []),
                ].join(tCommon("middleDot"))}
              </MenuItem>
            ),
          )}
        </TextField>
      ) : (
        <LinearProgress />
      )}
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

export default SwapDialog;
