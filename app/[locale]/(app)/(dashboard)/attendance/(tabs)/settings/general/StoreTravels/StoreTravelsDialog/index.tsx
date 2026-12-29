"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useForm, useWatch } from "react-hook-form";

import {
  type StoreTravelsForm,
  useStoreTravelsFormSchema,
} from "./definitions";

import FormBox from "@/components/FormBox";
import NumberSpinner from "@/components/NumberSpinner";

import { STORE_TRAVEL_MINUTES_MAX } from "@/constants/attendance";

import { zodResolver } from "@hookform/resolvers/zod";

import { useRouter } from "@/i18n/navigation";

import { DialogContentText } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { AttendanceStoreTravel } from "@/types/attendance";

import { attendancePath } from "@/utils/attendance";
import { fetcher } from "@/utils/fetcher";
import { getErrorMessage } from "@/utils/errors";

interface StoreTravelsDialogProps {
  organizationSlug: string;
  storeTravels: AttendanceStoreTravel[];
}

const StoreTravelsDialog = ({
  organizationSlug,
  storeTravels,
}: StoreTravelsDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const router = useRouter();

  const tAttendance = useTranslations("attendance");

  const storeTravelsFormSchema = useStoreTravelsFormSchema();

  const {
    control,
    formState: { errors, isSubmitted },
    handleSubmit,
    setValue,
  } = useForm<StoreTravelsForm>({
    defaultValues: {
      storeTravels: storeTravels.map(({ minutes, organizationId }) => ({
        minutes,
        organizationId,
      })),
    },
    resolver: zodResolver(storeTravelsFormSchema),
  });

  const values = useWatch({ control, name: "storeTravels" });

  const onSubmitHandler = async (form: StoreTravelsForm) => {
    try {
      setDialog({ confirmLoading: true });

      for (const [index, storeTravel] of form.storeTravels.entries())
        if (
          storeTravel.minutes !== null &&
          storeTravel.minutes !== storeTravels[index].minutes
        )
          await fetcher(
            attendancePath(organizationSlug, "org", "settings/store-travels"),
            {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(storeTravel),
            },
          );

      enqueueSnackbar(tAttendance("storeTravels.updated"), {
        variant: "success",
      });

      closeDialog();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      setDialog({ confirmLoading: false });
    }

    router.refresh();
  };

  return (
    <FormBox
      id="attendance-store-travels-form"
      onSubmit={handleSubmit(onSubmitHandler)}
    >
      <DialogContentText>{tAttendance("storeTravels.hint")}</DialogContentText>
      {storeTravels.map(({ organizationId, organizationName }, index) => (
        <NumberSpinner
          error={!!errors.storeTravels?.[index]?.minutes}
          fullWidth
          helperText={errors.storeTravels?.[index]?.minutes?.message}
          key={organizationId}
          label={tAttendance("storeTravels.toMinutes", {
            store: organizationName,
          })}
          max={STORE_TRAVEL_MINUTES_MAX}
          min={0}
          onValueChange={(value) =>
            setValue(`storeTravels.${index}.minutes`, value, {
              shouldValidate: isSubmitted,
            })
          }
          value={values[index].minutes}
        />
      ))}
    </FormBox>
  );
};

export default StoreTravelsDialog;
