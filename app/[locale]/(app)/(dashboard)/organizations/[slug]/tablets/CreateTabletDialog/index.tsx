"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";

import { type TabletForm, useTabletFormSchema } from "./definitions";

import FormBox from "@/components/FormBox";

import { zodResolver } from "@hookform/resolvers/zod";

import { MenuItem, TextField } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { tabletPurposeValues } from "@/types/api";
import type { CreateTabletDto, Tablet } from "@/types/organizations";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

interface CreateTabletDialogProps {
  code?: string;
  onCreated: () => void;
  tabletsUrl: string;
}

const CreateTabletDialog = ({
  code = "",
  onCreated,
  tabletsUrl,
}: CreateTabletDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tTablets = useTranslations("organizations.tablets");

  const tabletFormSchema = useTabletFormSchema();

  const {
    control,
    formState: { errors },
    handleSubmit,
    register,
    setValue,
  } = useForm<TabletForm>({
    defaultValues: { code, name: "", purpose: "order" },
    resolver: zodResolver(tabletFormSchema),
  });

  const purpose = useWatch({ control, name: "purpose" });

  const onSubmitHandler = async (values: TabletForm) => {
    try {
      setDialog({ confirmLoading: true });

      await fetcher<Tablet>(tabletsUrl, {
        body: JSON.stringify(values satisfies CreateTabletDto),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      enqueueSnackbar(
        tTablets("actions.create.success", { name: values.name }),
        { variant: "success" },
      );

      closeDialog();

      onCreated();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      setDialog({ confirmLoading: false });
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id="create-tablet-form" onSubmit={onSubmit}>
      <TextField
        autoComplete="off"
        error={!!errors.code}
        fullWidth
        helperText={errors.code?.message ?? tTablets("code.helperText")}
        label={tTablets("code.label")}
        placeholder={tTablets("code.placeholder")}
        required
        slotProps={{ htmlInput: { maxLength: 32 } }}
        {...register("code")}
      />
      <TextField
        error={!!errors.name}
        fullWidth
        helperText={errors.name?.message}
        label={tTablets("name.label")}
        placeholder={tTablets("name.placeholder")}
        required
        slotProps={{ htmlInput: { maxLength: 50 } }}
        {...register("name")}
      />
      <TextField
        fullWidth
        helperText={tTablets(`purpose.helperText.${purpose}`)}
        label={tTablets("purpose.label")}
        onChange={(event) =>
          setValue("purpose", event.target.value as TabletForm["purpose"])
        }
        select
        value={purpose}
      >
        {tabletPurposeValues.map((value) => (
          <MenuItem key={value} value={value}>
            {tTablets(`purpose.${value}`)}
          </MenuItem>
        ))}
      </TextField>
    </FormBox>
  );
};

export default CreateTabletDialog;
