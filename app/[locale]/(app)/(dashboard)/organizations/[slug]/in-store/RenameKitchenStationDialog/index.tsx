"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm } from "react-hook-form";

import {
  type KitchenStationForm,
  useKitchenStationFormSchema,
} from "../definitions";

import FormBox from "@/components/FormBox";

import { zodResolver } from "@hookform/resolvers/zod";

import { TextField } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { KitchenStation, UpdateKitchenStationDto } from "@/types/orders";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

interface RenameKitchenStationDialogProps {
  name: string;
  onChanged: () => Promise<unknown>;
  stationUrl: string;
}

const RenameKitchenStationDialog = ({
  name,
  onChanged,
  stationUrl,
}: RenameKitchenStationDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tOrganizations = useTranslations("organizations");

  const kitchenStationFormSchema = useKitchenStationFormSchema();

  const {
    formState: { errors },
    handleSubmit,
    register,
  } = useForm<KitchenStationForm>({
    defaultValues: { name },
    resolver: zodResolver(kitchenStationFormSchema),
  });

  const onSubmitHandler = async ({ name }: KitchenStationForm) => {
    try {
      setDialog({ confirmLoading: true });

      await fetcher<KitchenStation>(stationUrl, {
        body: JSON.stringify({ name } satisfies UpdateKitchenStationDto),
        headers: { "Content-Type": "application/json" },
        method: "PATCH",
      });

      enqueueSnackbar(
        tOrganizations("inStore.kitchenStations.renameSuccess", { name }),
        { variant: "success" },
      );

      closeDialog();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      setDialog({ confirmLoading: false });
    } finally {
      await onChanged();
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id="rename-kitchen-station-form" onSubmit={onSubmit}>
      <TextField
        error={!!errors.name}
        fullWidth
        helperText={errors.name?.message}
        label={tOrganizations("inStore.kitchenStations.name.label")}
        placeholder={tOrganizations("inStore.kitchenStations.name.placeholder")}
        required
        slotProps={{ htmlInput: { maxLength: 50 } }}
        {...register("name")}
      />
    </FormBox>
  );
};

export default RenameKitchenStationDialog;
