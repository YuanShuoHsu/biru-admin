"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";

import { type BalanceForm, useBalanceFormSchema } from "./definitions";

import FormBox from "@/components/FormBox";
import NumberSpinner from "@/components/NumberSpinner";

import { STORE_TIMEZONE } from "@/constants/timezone";

import { zodResolver } from "@hookform/resolvers/zod";

import { ListItemText, MenuItem, TextField } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  AttendanceEmployeeSummary,
  AttendanceLeaveBalance,
  AttendanceLeaveType,
} from "@/types/attendance";

import { attendancePath } from "@/utils/attendance";
import { fetcher } from "@/utils/fetcher";
import { getErrorMessage } from "@/utils/errors";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

interface BalanceDialogProps {
  balance?: AttendanceLeaveBalance;
  employees: AttendanceEmployeeSummary[];
  leaveTypes: AttendanceLeaveType[];
  mutate: () => void;
  organizationSlug: string;
}

const BalanceDialog = ({
  balance,
  employees,
  leaveTypes,
  mutate,
  organizationSlug,
}: BalanceDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tAttendance = useTranslations("attendance");

  const balanceFormSchema = useBalanceFormSchema();

  const {
    control,
    formState: { errors, isSubmitted },
    handleSubmit,
    setValue,
  } = useForm<BalanceForm>({
    defaultValues: {
      employeeId: balance?.employeeId ?? "",
      grantedMinutes: balance?.grantedMinutes ?? 0,
      leaveTypeId: balance?.leaveTypeId ?? "",
      year: balance?.year ?? dayjs().tz(STORE_TIMEZONE).year(),
    },
    resolver: zodResolver(balanceFormSchema),
  });

  const [employeeId, grantedMinutes, leaveTypeId, year] = useWatch({
    control,
    name: ["employeeId", "grantedMinutes", "leaveTypeId", "year"],
  });

  const employeeOptions = balance
    ? [
        {
          email: balance.employeeEmail,
          id: balance.employeeId,
          name: balance.employeeName,
        },
      ]
    : employees;

  const leaveTypeOptions = balance
    ? [{ id: balance.leaveTypeId, name: balance.leaveTypeName }]
    : leaveTypes.filter(({ statutoryKind }) => statutoryKind === "custom");

  const onSubmitHandler = async (values: BalanceForm) => {
    try {
      setDialog({ confirmLoading: true });

      await fetcher(attendancePath(organizationSlug, "org", "leave-balances"), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });

      enqueueSnackbar(
        tAttendance("balances.saved", {
          leaveType:
            leaveTypeOptions.find(({ id }) => id === values.leaveTypeId)
              ?.name ?? "",
          name:
            employeeOptions.find(({ id }) => id === values.employeeId)?.name ??
            "",
          year: String(values.year),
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
    <FormBox id="attendance-balance-form" onSubmit={onSubmit}>
      <TextField
        disabled={!!balance}
        error={!!errors.employeeId}
        fullWidth
        helperText={errors.employeeId?.message}
        label={tAttendance("employee")}
        onChange={(event) =>
          setValue("employeeId", event.target.value, {
            shouldValidate: isSubmitted,
          })
        }
        required
        select
        value={employeeId}
      >
        {employeeOptions.map(({ email, id, name }) => (
          <MenuItem key={id} value={id}>
            <ListItemText
              primary={name}
              secondary={email}
              slotProps={{ secondary: { variant: "caption" } }}
            />
          </MenuItem>
        ))}
      </TextField>
      <TextField
        disabled={!!balance}
        error={!!errors.leaveTypeId}
        fullWidth
        helperText={errors.leaveTypeId?.message}
        label={tAttendance("leaveType.label")}
        onChange={(event) =>
          setValue("leaveTypeId", event.target.value, {
            shouldValidate: isSubmitted,
          })
        }
        required
        select
        value={leaveTypeId}
      >
        {leaveTypeOptions.map(({ id, name }) => (
          <MenuItem key={id} value={id}>
            {name}
          </MenuItem>
        ))}
      </TextField>
      <NumberSpinner
        disabled={!!balance}
        error={!!errors.year}
        fullWidth
        helperText={errors.year?.message}
        label={tAttendance("year")}
        max={2099}
        min={2026}
        onValueChange={(value) =>
          setValue("year", value ?? 2026, { shouldValidate: isSubmitted })
        }
        value={year}
      />
      <NumberSpinner
        error={!!errors.grantedMinutes}
        fullWidth
        helperText={
          errors.grantedMinutes?.message ??
          (balance ? undefined : tAttendance("balances.overwriteHint"))
        }
        label={tAttendance("balances.grantedHours")}
        max={8760}
        min={0}
        onValueChange={(value) =>
          setValue(
            "grantedMinutes",
            (value ?? 0) * 60 + (grantedMinutes % 60),
            {
              shouldValidate: isSubmitted,
            },
          )
        }
        value={Math.floor(grantedMinutes / 60)}
      />
      <NumberSpinner
        error={!!errors.grantedMinutes}
        fullWidth
        label={tAttendance("balances.grantedMinutes")}
        max={59}
        min={0}
        onValueChange={(value) =>
          setValue(
            "grantedMinutes",
            Math.floor(grantedMinutes / 60) * 60 + (value ?? 0),
            { shouldValidate: isSubmitted },
          )
        }
        value={grantedMinutes % 60}
      />
    </FormBox>
  );
};

export default BalanceDialog;
