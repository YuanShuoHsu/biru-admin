"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";

import {
  type UpdateOrderLabelForm,
  useOrderLabelFormSchema,
} from "./definitions";
import OrderLabelPreview from "../OrderLabelPreview";

import FormBox from "@/components/FormBox";

import { zodResolver } from "@hookform/resolvers/zod";

import {
  FormControl,
  FormControlLabel,
  FormHelperText,
  Switch,
  TextField,
} from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { OrderLabelSetting } from "@/types/organizations";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

export const UPDATE_ORDER_LABEL_FORM_ID = "update-order-label-form";

interface UpdateOrderLabelDialogProps {
  onUpdated: (setting: OrderLabelSetting) => Promise<unknown>;
  setting: OrderLabelSetting;
  settingUrl: string;
}

const UpdateOrderLabelDialog = ({
  onUpdated,
  setting,
  settingUrl,
}: UpdateOrderLabelDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tOrganizations = useTranslations("organizations");

  const orderLabelFormSchema = useOrderLabelFormSchema();

  const {
    control,
    formState: { errors },
    handleSubmit,
    register,
    setValue,
  } = useForm<UpdateOrderLabelForm>({
    defaultValues: {
      autoPrint: setting.autoPrint,
      heightMm: String(setting.heightMm),
      widthMm: String(setting.widthMm),
    },
    resolver: zodResolver(orderLabelFormSchema),
  });

  const values = useWatch({ control });
  const { data: valid } = orderLabelFormSchema.safeParse(values);

  const onSubmitHandler = async ({
    autoPrint,
    heightMm,
    widthMm,
  }: UpdateOrderLabelForm) => {
    try {
      setDialog({ confirmLoading: true });

      const updated = await fetcher<OrderLabelSetting>(settingUrl, {
        body: JSON.stringify({
          autoPrint,
          heightMm: Number(heightMm),
          widthMm: Number(widthMm),
        } satisfies OrderLabelSetting),
        headers: { "Content-Type": "application/json" },
        method: "PUT",
      });

      enqueueSnackbar(tOrganizations("inStore.orderLabel.success"), {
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
    <FormBox id={UPDATE_ORDER_LABEL_FORM_ID} onSubmit={onSubmit}>
      <TextField
        error={!!errors.widthMm}
        fullWidth
        helperText={errors.widthMm?.message}
        label={tOrganizations("inStore.orderLabel.widthMm")}
        slotProps={{ htmlInput: { inputMode: "numeric" } }}
        {...register("widthMm")}
      />
      <TextField
        error={!!errors.heightMm}
        fullWidth
        helperText={errors.heightMm?.message}
        label={tOrganizations("inStore.orderLabel.heightMm")}
        slotProps={{ htmlInput: { inputMode: "numeric" } }}
        {...register("heightMm")}
      />
      <FormControl fullWidth>
        <FormControlLabel
          control={
            <Switch
              checked={!!values.autoPrint}
              onChange={(_event, checked) => setValue("autoPrint", checked)}
            />
          }
          label={tOrganizations("inStore.orderLabel.autoPrint.label")}
        />
        <FormHelperText>
          {tOrganizations("inStore.orderLabel.autoPrint.helperText")}
        </FormHelperText>
      </FormControl>
      {valid && (
        <OrderLabelPreview
          heightMm={Number(valid.heightMm)}
          settingUrl={settingUrl}
          widthMm={Number(valid.widthMm)}
        />
      )}
    </FormBox>
  );
};

export default UpdateOrderLabelDialog;
