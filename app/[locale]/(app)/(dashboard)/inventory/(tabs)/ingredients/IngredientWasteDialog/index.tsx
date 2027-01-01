"use client";

import dayjs from "dayjs";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { NumericFormat } from "react-number-format";
import useSWR from "swr";

import {
  type IngredientWasteFormInput,
  type IngredientWasteFormOutput,
  useIngredientWasteFormSchema,
} from "./definitions";

import { useShortfallWarning } from "../useShortfallWarning";

import FormBox from "@/components/FormBox";

import { zodResolver } from "@hookform/resolvers/zod";

import { apiClient } from "@/lib/api-client";

import { Alert, MenuItem, TextField } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { wasteReasonValues } from "@/types/api";
import type {
  Ingredient,
  InventoryTransactionListResponse,
} from "@/types/inventory";

import { getErrorMessage } from "@/utils/errors";
import type { FetchError } from "@/utils/fetcher";
import { localize } from "@/utils/locale";

const RECENT_AUTO_WASTE_DAYS = 3;

interface IngredientWasteDialogProps {
  ingredient: Ingredient;
  mutate: () => void;
}

const IngredientWasteDialog = ({
  ingredient,
  mutate,
}: IngredientWasteDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const format = useFormatter();
  const locale = useLocale();

  const tCommon = useTranslations("common");
  const tInventory = useTranslations("inventory");

  const warnShortfalls = useShortfallWarning();

  const [idempotencyKey] = useState(() => crypto.randomUUID());

  const ingredientWasteFormSchema = useIngredientWasteFormSchema();
  const {
    control,
    formState: { errors, isSubmitted },
    handleSubmit,
    register,
    setValue,
  } = useForm<IngredientWasteFormInput, unknown, IngredientWasteFormOutput>({
    defaultValues: { note: "", quantity: "", wasteReason: "" },
    resolver: zodResolver(ingredientWasteFormSchema),
  });

  const quantity = useWatch({ control, name: "quantity" });
  const wasteReason = useWatch({ control, name: "wasteReason" });

  const { data: expiredWaste } = useSWR<InventoryTransactionListResponse>(
    wasteReason === "expired" &&
      `/api/ingredients/${ingredient.id}/inventory-transactions?filterField=wasteReason&filterOperator=is&filterValue=expired&limit=100`,
  );
  const autoWastes = expiredWaste?.data.filter(
    ({ createdAt, createdBy }) =>
      !createdBy && dayjs().diff(createdAt, "day") < RECENT_AUTO_WASTE_DAYS,
  );

  const onSubmitHandler = async (values: IngredientWasteFormOutput) => {
    try {
      setDialog({ confirmLoading: true });

      const { data } = await apiClient.POST(
        "/api/ingredients/{ingredientId}/waste",
        {
          params: {
            header: { "Idempotency-Key": idempotencyKey },
            path: { ingredientId: ingredient.id },
          },
          body: {
            note: values.note || null,
            quantity: values.quantity,
            wasteReason: values.wasteReason,
          },
        },
      );

      enqueueSnackbar(
        tInventory("ingredients.actions.recordWaste.success", {
          name: localize(ingredient.name, locale),
        }),
        { variant: "success" },
      );

      closeDialog();

      mutate();
      warnShortfalls(data?.shortfalls ?? []);
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      if (
        (error as FetchError).info?.code === "submissionIdempotencyConflict"
      ) {
        closeDialog();

        mutate();
      } else setDialog({ confirmLoading: false });
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id="ingredient-waste-form" onSubmit={onSubmit}>
      <NumericFormat
        allowNegative={false}
        customInput={TextField}
        decimalScale={3}
        error={!!errors.quantity}
        fullWidth
        helperText={errors.quantity?.message}
        isAllowed={({ floatValue }) =>
          floatValue === undefined || floatValue <= 999999999.999
        }
        label={`${tInventory("ingredients.actions.recordWaste.quantity.label")}${tCommon("parenthesisOpen")}${tInventory(`units.${ingredient.unitCode}`)}${tCommon("parenthesisClose")}`}
        onValueChange={({ value }) =>
          setValue("quantity", value, { shouldValidate: isSubmitted })
        }
        placeholder={tInventory(
          "ingredients.actions.recordWaste.quantity.placeholder",
        )}
        required
        thousandSeparator=","
        value={quantity}
        valueIsNumericString
      />
      <TextField
        error={!!errors.wasteReason}
        fullWidth
        helperText={errors.wasteReason?.message}
        label={tInventory("transactions.wasteReason.label")}
        required
        select
        slotProps={{
          inputLabel: { shrink: true },
          select: {
            displayEmpty: true,
            renderValue: (selected) => {
              const value = wasteReasonValues.find(
                (reason) => reason === selected,
              );

              return value ? (
                tInventory(`transactions.wasteReason.options.${value}`)
              ) : (
                <em>{tInventory("transactions.wasteReason.placeholder")}</em>
              );
            },
          },
        }}
        value={wasteReason}
        {...register("wasteReason")}
      >
        <MenuItem disabled value="">
          <em>{tInventory("transactions.wasteReason.placeholder")}</em>
        </MenuItem>
        {wasteReasonValues.map((value) => (
          <MenuItem key={value} value={value}>
            {tInventory(`transactions.wasteReason.options.${value}`)}
          </MenuItem>
        ))}
      </TextField>
      {!!autoWastes?.length && (
        <Alert severity="warning">
          {tInventory("ingredients.actions.recordWaste.autoWasted", {
            entries: format.list(
              autoWastes.map(
                ({ createdAt, quantity }) =>
                  `${format.number(Math.abs(Number(quantity)), { maximumFractionDigits: 3 })} ${tInventory(`units.${ingredient.unitCode}`)}${tCommon("parenthesisOpen")}${format.dateTime(new Date(createdAt), "short")}${tCommon("parenthesisClose")}`,
              ),
            ),
          })}
        </Alert>
      )}
      <TextField
        error={!!errors.note}
        fullWidth
        helperText={errors.note?.message}
        label={`${tInventory("ingredients.transactionNote.label")} ${tCommon("optional")}`}
        placeholder={tInventory("ingredients.transactionNote.placeholder")}
        {...register("note")}
      />
    </FormBox>
  );
};

export default IngredientWasteDialog;
