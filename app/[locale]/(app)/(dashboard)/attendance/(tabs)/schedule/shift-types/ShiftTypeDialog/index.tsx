"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";

import { type ShiftTypeForm, useShiftTypeFormSchema } from "./definitions";

import FormBox from "@/components/FormBox";

import { zodResolver } from "@hookform/resolvers/zod";

import { TextField } from "@mui/material";
import { TimePicker } from "@mui/x-date-pickers/TimePicker";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  AttendanceShiftType,
  SaveAttendanceShiftTypeDto,
  UpdateAttendanceShiftTypeDto,
} from "@/types/attendance";

import { attendancePath } from "@/utils/attendance";
import { fetcher } from "@/utils/fetcher";
import { getErrorMessage } from "@/utils/errors";
import { toTimeDayjs } from "@/utils/openingHours";

interface ShiftTypeDialogProps {
  mutate: () => void;
  organizationSlug: string;
  shiftType?: AttendanceShiftType;
}

const ShiftTypeDialog = ({
  mutate,
  organizationSlug,
  shiftType,
}: ShiftTypeDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tAttendance = useTranslations("attendance");
  const tCommon = useTranslations("common");

  const shiftTypeFormSchema = useShiftTypeFormSchema();

  const {
    control,
    formState: { dirtyFields, errors, isSubmitted },
    handleSubmit,
    register,
    setValue,
  } = useForm<ShiftTypeForm>({
    defaultValues: {
      endTime: shiftType?.endTime ?? "",
      name: shiftType?.name ?? "",
      startTime: shiftType?.startTime ?? "",
    },
    resolver: zodResolver(shiftTypeFormSchema),
  });

  const [endTime, startTime] = useWatch({
    control,
    name: ["endTime", "startTime"],
  });

  const onSubmitHandler = async (values: ShiftTypeForm) => {
    try {
      setDialog({ confirmLoading: true });

      // 起訖時間要整組送出，只送其中一端會和別人剛存的另一端混成沒人設定過的時段
      const changes: UpdateAttendanceShiftTypeDto = {
        ...(dirtyFields.name && { name: values.name }),
        ...((dirtyFields.startTime || dirtyFields.endTime) && {
          endTime: values.endTime,
          startTime: values.startTime,
        }),
      };

      if (shiftType && !Object.keys(changes).length) {
        closeDialog();

        return;
      }

      await fetcher(
        attendancePath(
          organizationSlug,
          "org",
          shiftType ? `shift-types/${shiftType.id}` : "shift-types",
        ),
        {
          method: shiftType ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            shiftType ? changes : (values satisfies SaveAttendanceShiftTypeDto),
          ),
        },
      );

      enqueueSnackbar(
        tAttendance(
          shiftType
            ? "shiftTypes.actions.update.success"
            : "shiftTypes.actions.create.success",
          { name: values.name },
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
    <FormBox id="attendance-shift-type-form" onSubmit={onSubmit}>
      <TextField
        error={!!errors.name}
        fullWidth
        helperText={errors.name?.message}
        label={tAttendance("name")}
        required
        {...register("name")}
      />
      <TimePicker
        ampm={false}
        format="HH:mm"
        label={tAttendance("startsAt")}
        onChange={(time) =>
          setValue("startTime", time?.isValid() ? time.format("HH:mm") : "", {
            shouldDirty: true,
            shouldValidate: isSubmitted,
          })
        }
        slotProps={{
          textField: {
            error: !!errors.startTime,
            fullWidth: true,
            helperText: errors.startTime?.message,
            required: true,
          },
        }}
        value={toTimeDayjs(startTime)}
      />
      <TimePicker
        ampm={false}
        format="HH:mm"
        label={tAttendance("endsAt")}
        onChange={(time) =>
          setValue("endTime", time?.isValid() ? time.format("HH:mm") : "", {
            shouldDirty: true,
            shouldValidate: isSubmitted,
          })
        }
        slotProps={{
          textField: {
            error: !!errors.endTime,
            fullWidth: true,
            helperText:
              errors.endTime?.message ??
              (endTime && endTime < startTime
                ? tCommon("location.openingHours.nextDayTime", {
                    time: endTime,
                  })
                : undefined),
            required: true,
          },
        }}
        value={toTimeDayjs(endTime)}
      />
    </FormBox>
  );
};

export default ShiftTypeDialog;
