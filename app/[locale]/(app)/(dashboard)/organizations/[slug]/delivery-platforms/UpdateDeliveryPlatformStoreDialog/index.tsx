"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";

import {
  type DeliveryPlatformStoreForm,
  useDeliveryPlatformStoreFormSchema,
} from "./definitions";

import FormBox from "@/components/FormBox";

import { zodResolver } from "@hookform/resolvers/zod";

import {
  FormControlLabel,
  InputAdornment,
  Switch,
  TextField,
} from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  DeliveryPlatformStore,
  UpdateDeliveryPlatformStoreDto,
} from "@/types/organizations";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

export const UPDATE_DELIVERY_PLATFORM_STORE_FORM_ID =
  "update-delivery-platform-store-form";

interface UpdateDeliveryPlatformStoreDialogProps {
  onUpdated: (stores: DeliveryPlatformStore[]) => void;
  organizationId: string;
  store: DeliveryPlatformStore;
}

const UpdateDeliveryPlatformStoreDialog = ({
  onUpdated,
  organizationId,
  store: {
    commissionRate: initialCommissionRate,
    externalStoreId,
    isEnabled: initialIsEnabled,
    platform,
  },
}: UpdateDeliveryPlatformStoreDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tOrganizations = useTranslations("organizations");

  const deliveryPlatformStoreFormSchema = useDeliveryPlatformStoreFormSchema();

  const {
    control,
    formState: { errors },
    handleSubmit,
    register,
    setValue,
  } = useForm<DeliveryPlatformStoreForm>({
    defaultValues: {
      commissionRate: initialCommissionRate?.toString() ?? "",
      externalStoreId: externalStoreId ?? "",
      isEnabled: initialIsEnabled,
    },
    resolver: zodResolver(deliveryPlatformStoreFormSchema),
  });
  const isEnabled = useWatch({ control, name: "isEnabled" });

  const onSubmitHandler = async ({
    commissionRate,
    ...form
  }: DeliveryPlatformStoreForm) => {
    try {
      setDialog({ confirmLoading: true });

      const updated = await fetcher<DeliveryPlatformStore[]>(
        `/api/organizations/${organizationId}/delivery-platforms/${platform}`,
        {
          body: JSON.stringify({
            ...form,
            commissionRate: commissionRate ? Number(commissionRate) : null,
          } satisfies UpdateDeliveryPlatformStoreDto),
          headers: { "Content-Type": "application/json" },
          method: "PUT",
        },
      );

      enqueueSnackbar(tOrganizations("deliveryPlatforms.success"), {
        variant: "success",
      });

      closeDialog();

      onUpdated(updated);
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      setDialog({ confirmLoading: false });
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id={UPDATE_DELIVERY_PLATFORM_STORE_FORM_ID} onSubmit={onSubmit}>
      <TextField
        error={!!errors.externalStoreId}
        fullWidth
        helperText={
          errors.externalStoreId?.message ??
          tOrganizations("deliveryPlatforms.externalStoreId.helperText")
        }
        label={tOrganizations("deliveryPlatforms.externalStoreId.label")}
        slotProps={{ htmlInput: { maxLength: 100 } }}
        {...register("externalStoreId")}
      />
      <TextField
        error={!!errors.commissionRate}
        fullWidth
        helperText={
          errors.commissionRate?.message ??
          tOrganizations("deliveryPlatforms.commissionRate.helperText")
        }
        label={tOrganizations("deliveryPlatforms.commissionRate.label")}
        slotProps={{
          htmlInput: { inputMode: "decimal", maxLength: 5 },
          input: {
            endAdornment: <InputAdornment position="end">%</InputAdornment>,
          },
        }}
        {...register("commissionRate")}
      />
      <FormControlLabel
        control={
          <Switch
            checked={isEnabled}
            onChange={(_event, checked) => setValue("isEnabled", checked)}
          />
        }
        label={tOrganizations("deliveryPlatforms.isEnabled.switch")}
      />
    </FormBox>
  );
};

export default UpdateDeliveryPlatformStoreDialog;
