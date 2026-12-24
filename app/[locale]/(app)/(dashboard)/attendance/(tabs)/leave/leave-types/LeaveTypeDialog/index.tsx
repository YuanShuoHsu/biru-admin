"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";

import { type LeaveTypeForm, useLeaveTypeFormSchema } from "./definitions";

import FormBox from "@/components/FormBox";
import NumberSpinner from "@/components/NumberSpinner";

import { zodResolver } from "@hookform/resolvers/zod";

import {
  Checkbox,
  FormControlLabel,
  TextField,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  AttendanceLeaveType,
  SaveAttendanceLeaveTypeDto,
  UpdateAttendanceLeaveTypeDto,
} from "@/types/attendance";

import { attendancePath, getStatutoryLeaveName } from "@/utils/attendance";
import { fetcher } from "@/utils/fetcher";
import { getErrorMessage } from "@/utils/errors";

const StyledFormControlLabel = styled(FormControlLabel)({
  alignSelf: "flex-start",
});

interface LeaveTypeDialogProps {
  leaveType?: AttendanceLeaveType;
  mutate: () => void;
  organizationSlug: string;
}

const LeaveTypeDialog = ({
  leaveType,
  mutate,
  organizationSlug,
}: LeaveTypeDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tAttendance = useTranslations("attendance");

  const statutoryPaidPercent = leaveType?.statutoryPaidPercent ?? null;

  const leaveTypeFormSchema = useLeaveTypeFormSchema(statutoryPaidPercent ?? 0);

  const {
    control,
    formState: { dirtyFields, errors, isSubmitted },
    handleSubmit,
    register,
    setValue,
  } = useForm<LeaveTypeForm>({
    defaultValues: {
      enabled: leaveType?.enabled ?? true,
      name: leaveType?.name ?? "",
      overridden: leaveType?.paidPercent != null,
      paidPercent: leaveType?.paidPercent ?? statutoryPaidPercent ?? 0,
      requiresBalance: leaveType?.requiresBalance ?? true,
    },
    resolver: zodResolver(leaveTypeFormSchema),
  });

  const [enabled, overridden, paidPercent, requiresBalance] = useWatch({
    control,
    name: ["enabled", "overridden", "paidPercent", "requiresBalance"],
  });

  const onSubmitHandler = async (values: LeaveTypeForm) => {
    try {
      setDialog({ confirmLoading: true });

      const body = {
        enabled: values.enabled,
        name: values.name,
        paidPercent: values.paidPercent,
        requiresBalance: values.requiresBalance,
      } satisfies SaveAttendanceLeaveTypeDto;
      const changes: UpdateAttendanceLeaveTypeDto =
        statutoryPaidPercent === null
          ? Object.fromEntries(
              Object.entries(body).filter(
                ([field]) => dirtyFields[field as keyof LeaveTypeForm],
              ),
            )
          : dirtyFields.overridden || dirtyFields.paidPercent
            ? { paidPercent: values.overridden ? values.paidPercent : null }
            : {};

      if (leaveType && !Object.keys(changes).length) {
        closeDialog();

        return;
      }

      await fetcher(
        attendancePath(
          organizationSlug,
          "org",
          leaveType ? `leave-types/${leaveType.id}` : "leave-types",
        ),
        {
          method: leaveType ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(leaveType ? changes : body),
        },
      );

      enqueueSnackbar(
        tAttendance(
          leaveType
            ? "leaveTypes.actions.update.success"
            : "leaveTypes.actions.create.success",
          {
            name: leaveType
              ? getStatutoryLeaveName(tAttendance, {
                  ...leaveType,
                  name: values.name,
                })
              : values.name,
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
    <FormBox id="attendance-leave-type-form" onSubmit={onSubmit}>
      {statutoryPaidPercent === null ? (
        <TextField
          error={!!errors.name}
          fullWidth
          helperText={errors.name?.message}
          label={tAttendance("name")}
          required
          {...register("name")}
        />
      ) : (
        <>
          <TextField
            fullWidth
            label={tAttendance("name")}
            required
            slotProps={{ input: { readOnly: true } }}
            value={leaveType && getStatutoryLeaveName(tAttendance, leaveType)}
          />
          <Typography color="textSecondary" variant="body2">
            {tAttendance("statutoryPaidPercent", {
              percent: statutoryPaidPercent,
            })}
          </Typography>
          <StyledFormControlLabel
            control={
              <Checkbox
                checked={overridden}
                onChange={(_, checked) => {
                  setValue("overridden", checked, { shouldDirty: true });
                  if (!checked)
                    setValue("paidPercent", statutoryPaidPercent, {
                      shouldDirty: true,
                    });
                }}
              />
            }
            label={tAttendance("aboveStatutory")}
          />
        </>
      )}
      {(statutoryPaidPercent === null || overridden) && (
        <NumberSpinner
          error={!!errors.paidPercent}
          fullWidth
          helperText={errors.paidPercent?.message}
          label={tAttendance("paidPercent")}
          max={100}
          min={statutoryPaidPercent ?? 0}
          onValueChange={(value) =>
            setValue("paidPercent", value ?? statutoryPaidPercent ?? 0, {
              shouldDirty: true,
              shouldValidate: isSubmitted,
            })
          }
          value={paidPercent}
        />
      )}
      {statutoryPaidPercent === null && (
        <>
          <StyledFormControlLabel
            control={
              <Checkbox
                checked={requiresBalance}
                onChange={(_, checked) =>
                  setValue("requiresBalance", checked, { shouldDirty: true })
                }
              />
            }
            label={tAttendance("requiresBalance")}
          />
          <StyledFormControlLabel
            control={
              <Checkbox
                checked={enabled}
                onChange={(_, checked) =>
                  setValue("enabled", checked, { shouldDirty: true })
                }
              />
            }
            label={tAttendance("enabled")}
          />
        </>
      )}
    </FormBox>
  );
};

export default LeaveTypeDialog;
