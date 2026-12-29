"use client";

import { useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import type { BaseSyntheticEvent } from "react";
import { useForm } from "react-hook-form";

import {
  type LotHoldAction,
  type LotHoldForm,
  useLotHoldFormSchema,
} from "./definitions";

import FormBox from "@/components/FormBox";

import { zodResolver } from "@hookform/resolvers/zod";

import { apiClient } from "@/lib/api-client";

import { DialogContentText, TextField } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { Ingredient, IngredientLot } from "@/types/inventory";

import { getErrorMessage } from "@/utils/errors";
import { localize } from "@/utils/locale";

export type { LotHoldAction };

export const LOT_HOLD_FORM_ID = "lot-hold-form";

interface LotHoldDialogProps {
  action: LotHoldAction;
  ingredient: Ingredient;
  lot: IngredientLot;
  mutate: () => Promise<unknown>;
}

const LotHoldDialog = ({
  action,
  ingredient,
  lot,
  mutate,
}: LotHoldDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const locale = useLocale();

  const tCommon = useTranslations("common");
  const tInventory = useTranslations("inventory");

  const {
    formState: { errors },
    handleSubmit,
    register,
  } = useForm<LotHoldForm>({
    defaultValues: { note: "" },
    resolver: zodResolver(useLotHoldFormSchema(action)),
  });

  const name = localize(ingredient.name, locale);

  const onSubmitHandler = async ({ note }: LotHoldForm) => {
    const params = { path: { ingredientId: ingredient.id, lotId: lot.id } };

    try {
      setDialog({ confirmLoading: true });

      if (action === "hold")
        await apiClient.POST(
          "/api/ingredients/{ingredientId}/lots/{lotId}/hold",
          {
            params,
            body: { reason: note },
          },
        );
      else if (action === "release")
        await apiClient.POST(
          "/api/ingredients/{ingredientId}/lots/{lotId}/release",
          { params, body: { note: note || null } },
        );
      else
        await apiClient.POST(
          "/api/ingredients/{ingredientId}/lots/{lotId}/discard",
          { params, body: { note: note || null } },
        );

      enqueueSnackbar(tInventory(`lots.actions.${action}.success`, { name }), {
        variant: "success",
      });

      closeDialog();

      void mutate();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      setDialog({ confirmLoading: false });
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id={LOT_HOLD_FORM_ID} onSubmit={onSubmit}>
      <DialogContentText>
        {tInventory.rich(`lots.actions.${action}.confirm`, {
          bold: (chunks) => <strong>{chunks}</strong>,
          name,
        })}
      </DialogContentText>
      <TextField
        error={!!errors.note}
        fullWidth
        helperText={errors.note?.message}
        label={
          action === "hold"
            ? tInventory("lots.holdReason.label")
            : `${tInventory("transactions.note.label")} ${tCommon("optional")}`
        }
        multiline
        required={action === "hold"}
        {...register("note")}
      />
    </FormBox>
  );
};

export default LotHoldDialog;
