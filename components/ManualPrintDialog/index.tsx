"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";

import {
  MANUAL_PRINT_MAX_COPIES,
  type ManualPrintForm,
  useManualPrintFormSchema,
} from "./definitions";

import FormBox from "@/components/FormBox";
import NumberSpinner from "@/components/NumberSpinner";

import { zodResolver } from "@hookform/resolvers/zod";

import { TextField } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { CreateManualPrintJobDto } from "@/types/organizations";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

interface ManualPrintDialogProps {
  organizationSlug: string;
  text: string;
}

const ManualPrintDialog = ({
  organizationSlug,
  text,
}: ManualPrintDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const tOrganizations = useTranslations("organizations");

  const manualPrintFormSchema = useManualPrintFormSchema();

  const {
    control,
    formState: { errors, isSubmitted },
    handleSubmit,
    register,
    setValue,
  } = useForm<ManualPrintForm>({
    defaultValues: { copies: 1, text },
    resolver: zodResolver(manualPrintFormSchema),
  });

  const copies = useWatch({ control, name: "copies" });

  const onSubmitHandler = async (values: ManualPrintForm) => {
    try {
      setDialog({ confirmLoading: true });

      await fetcher(
        `/api/organizations/${organizationSlug}/manual-print-jobs`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(values satisfies CreateManualPrintJobDto),
        },
      );

      enqueueSnackbar(tOrganizations("inStore.print.success"), {
        variant: "success",
      });

      closeDialog();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      setDialog({ confirmLoading: false });
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id="manual-print-form" onSubmit={onSubmit}>
      <TextField
        error={!!errors.text}
        fullWidth
        helperText={errors.text?.message}
        label={tOrganizations("manualPrint.text.label")}
        minRows={4}
        multiline
        placeholder={tOrganizations("manualPrint.text.placeholder")}
        required
        slotProps={{ inputLabel: { shrink: true } }}
        {...register("text")}
      />
      <NumberSpinner
        error={!!errors.copies}
        fullWidth
        helperText={errors.copies?.message}
        label={tOrganizations("manualPrint.copies.label")}
        max={MANUAL_PRINT_MAX_COPIES}
        min={1}
        onValueChange={(value) =>
          setValue("copies", value as number, { shouldValidate: isSubmitted })
        }
        value={copies}
      />
    </FormBox>
  );
};

export default ManualPrintDialog;
