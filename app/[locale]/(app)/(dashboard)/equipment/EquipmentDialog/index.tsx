"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent, useMemo } from "react";
import { useForm, useWatch } from "react-hook-form";

import { type EquipmentForm, useEquipmentFormSchema } from "./definitions";

import FormBox from "@/components/FormBox";

import { STORE_TIMEZONE } from "@/constants/timezone";

import { zodResolver } from "@hookform/resolvers/zod";

import { TextField } from "@mui/material";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  CreateEquipmentDto,
  Equipment,
  UpdateEquipmentDto,
} from "@/types/equipment";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

interface EquipmentDialogProps {
  equipment: Equipment | null;
  mutate: () => void;
  organizationSlug: string;
}

const EquipmentDialog = ({
  equipment,
  mutate,
  organizationSlug,
}: EquipmentDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tEquipment = useTranslations("equipment");
  const tCommon = useTranslations("common");

  const equipmentFormSchema = useEquipmentFormSchema();
  const {
    control,
    formState: { dirtyFields, errors, isSubmitted },
    handleSubmit,
    register,
    setValue,
  } = useForm<EquipmentForm>({
    defaultValues: {
      brand: equipment?.brand ?? "",
      model: equipment?.model ?? "",
      name: equipment?.name ?? "",
      note: equipment?.note ?? "",
      purchasedOn: equipment?.purchasedOn ?? "",
    },
    resolver: zodResolver(equipmentFormSchema),
  });

  const purchasedOn = useWatch({ control, name: "purchasedOn" });
  const purchasedOnDate = useMemo(
    () => (purchasedOn ? dayjs.tz(purchasedOn, STORE_TIMEZONE) : null),
    [purchasedOn],
  );

  const action = equipment ? "update" : "create";

  const onSubmitHandler = async (values: EquipmentForm) => {
    try {
      setDialog({ confirmLoading: true });

      const body = {
        brand: values.brand || null,
        model: values.model || null,
        name: values.name,
        note: values.note || null,
        purchasedOn: values.purchasedOn || null,
      } satisfies CreateEquipmentDto;
      const changes: UpdateEquipmentDto = Object.fromEntries(
        Object.entries(body).filter(
          ([field]) => dirtyFields[field as keyof EquipmentForm],
        ),
      );

      if (equipment && !Object.keys(changes).length) {
        closeDialog();

        return;
      }

      await fetcher<Equipment>(
        `/api/organizations/${organizationSlug}/equipment${equipment ? `/${equipment.id}` : ""}`,
        {
          method: equipment ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(equipment ? changes : body),
        },
      );

      enqueueSnackbar(tEquipment(`actions.${action}.success`), {
        variant: "success",
      });

      closeDialog();

      mutate();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      setDialog({ confirmLoading: false });
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id="equipment-form" onSubmit={onSubmit}>
      <TextField
        error={!!errors.name}
        fullWidth
        helperText={errors.name?.message}
        label={tEquipment("name.label")}
        placeholder={tEquipment("name.placeholder")}
        required
        {...register("name")}
      />
      <TextField
        error={!!errors.brand}
        fullWidth
        helperText={errors.brand?.message}
        label={`${tEquipment("brand.label")} ${tCommon("optional")}`}
        placeholder={tEquipment("brand.placeholder")}
        {...register("brand")}
      />
      <TextField
        error={!!errors.model}
        fullWidth
        helperText={errors.model?.message}
        label={`${tEquipment("model.label")} ${tCommon("optional")}`}
        placeholder={tEquipment("model.placeholder")}
        {...register("model")}
      />
      <DatePicker
        label={`${tEquipment("purchasedOn.label")} ${tCommon("optional")}`}
        onChange={(value) =>
          setValue(
            "purchasedOn",
            !value
              ? ""
              : value.isValid()
                ? value.format("YYYY-MM-DD")
                : "Invalid Date",
            { shouldDirty: true, shouldValidate: isSubmitted },
          )
        }
        slotProps={{
          field: { clearable: true },
          textField: {
            error: !!errors.purchasedOn,
            fullWidth: true,
            helperText: errors.purchasedOn?.message,
          },
        }}
        timezone={STORE_TIMEZONE}
        value={purchasedOnDate}
      />
      <TextField
        error={!!errors.note}
        fullWidth
        helperText={errors.note?.message}
        label={`${tEquipment("note.label")} ${tCommon("optional")}`}
        multiline
        placeholder={tEquipment("note.placeholder")}
        {...register("note")}
      />
    </FormBox>
  );
};

export default EquipmentDialog;
