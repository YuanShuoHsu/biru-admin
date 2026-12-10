"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm } from "react-hook-form";

import { type UpdateWifiForm, useWifiFormSchema } from "./definitions";

import FormBox from "@/components/FormBox";

import { zodResolver } from "@hookform/resolvers/zod";

import { TextField } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  OrganizationWifi,
  UpdateOrganizationWifiDto,
} from "@/types/organizations";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

interface UpdateWifiDialogProps {
  onUpdated: (wifi: OrganizationWifi) => Promise<unknown>;
  wifi: OrganizationWifi;
  wifiUrl: string;
}

const UpdateWifiDialog = ({
  onUpdated,
  wifi,
  wifiUrl,
}: UpdateWifiDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tOrganizations = useTranslations("organizations");

  const wifiFormSchema = useWifiFormSchema();

  const {
    formState: { errors },
    handleSubmit,
    register,
  } = useForm<UpdateWifiForm>({
    defaultValues: wifi,
    resolver: zodResolver(wifiFormSchema),
  });

  const onSubmitHandler = async (values: UpdateWifiForm) => {
    try {
      setDialog({ confirmLoading: true });

      const updated = await fetcher<OrganizationWifi>(wifiUrl, {
        body: JSON.stringify(values satisfies UpdateOrganizationWifiDto),
        headers: { "Content-Type": "application/json" },
        method: "PUT",
      });

      enqueueSnackbar(tOrganizations("inStore.wifi.success"), {
        variant: "success",
      });

      closeDialog();

      await onUpdated(updated);
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      setDialog({ confirmLoading: false });
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id="update-wifi-form" onSubmit={onSubmit}>
      <TextField
        error={!!errors.ssid}
        fullWidth
        helperText={
          errors.ssid?.message || tOrganizations("inStore.wifi.ssid.helperText")
        }
        label={tOrganizations("inStore.wifi.ssid.label")}
        slotProps={{ htmlInput: { maxLength: 32 } }}
        {...register("ssid")}
      />
      <TextField
        error={!!errors.password}
        fullWidth
        helperText={errors.password?.message}
        label={tOrganizations("inStore.wifi.password.label")}
        slotProps={{ htmlInput: { maxLength: 63 } }}
        {...register("password")}
      />
    </FormBox>
  );
};

export default UpdateWifiDialog;
