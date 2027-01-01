"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent, useMemo, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { NumericFormat } from "react-number-format";
import useSWR, { useSWRConfig } from "swr";

import {
  type IngredientBatchForm,
  useIngredientBatchFormSchema,
} from "./definitions";

import { useShortfallWarning } from "../useShortfallWarning";

import FormBox from "@/components/FormBox";

import { PLATFORM_TIMEZONE } from "@/constants/timezone";

import { zodResolver } from "@hookform/resolvers/zod";

import { apiClient } from "@/lib/api-client";

import { Alert, TextField } from "@mui/material";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { BatchSuggestion, Ingredient } from "@/types/inventory";

import { getErrorMessage } from "@/utils/errors";
import type { FetchError } from "@/utils/fetcher";
import { localize } from "@/utils/locale";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

interface IngredientBatchDialogProps {
  ingredient: Ingredient;
  mutate: () => void;
  organizationSlug: string;
}

const IngredientBatchDialog = ({
  ingredient,
  mutate,
  organizationSlug,
}: IngredientBatchDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const format = useFormatter();
  const locale = useLocale();

  const tCommon = useTranslations("common");
  const tInventory = useTranslations("inventory");

  const warnShortfalls = useShortfallWarning();

  const [idempotencyKey] = useState(() => crypto.randomUUID());

  const ingredientBatchFormSchema = useIngredientBatchFormSchema();
  const {
    control,
    formState: { errors, isSubmitted },
    getValues,
    handleSubmit,
    register,
    setValue,
  } = useForm<IngredientBatchForm>({
    defaultValues: { expiresOn: "", note: "", quantity: "" },
    resolver: zodResolver(ingredientBatchFormSchema),
  });

  const expiresOn = useWatch({ control, name: "expiresOn" });
  const expiresOnDate = useMemo(
    () => (expiresOn ? dayjs.tz(expiresOn, PLATFORM_TIMEZONE) : null),
    [expiresOn],
  );
  const quantity = useWatch({ control, name: "quantity" });

  const { mutate: mutateCache } = useSWRConfig();
  const suggestionsUrl = `/api/organizations/${organizationSlug}/inventory/batch-suggestions`;
  const findSuggestion = (suggestions?: BatchSuggestion[]) =>
    suggestions?.find(({ ingredientId }) => ingredientId === ingredient.id);

  const prefilledRef = useRef(false);
  const { data: suggestions } = useSWR<BatchSuggestion[]>(suggestionsUrl, {
    // 快取裡的建議可能是上一批做完前的，只用這次重新抓到的結果預帶，避免重複製作
    onSuccess: (fresh) => {
      const found = findSuggestion(fresh);
      if (prefilledRef.current || !found?.suggestedBatches) return;
      if (!found.yieldQuantity) return;

      prefilledRef.current = true;
      if (!getValues("quantity"))
        setValue(
          "quantity",
          String(
            Math.round(found.suggestedBatches * found.yieldQuantity * 1000) /
              1000,
          ),
        );
    },
  });
  const suggestion = findSuggestion(suggestions);

  const formatQuantity = (value: number | string) =>
    `${format.number(Number(value), { maximumFractionDigits: 3 })} ${tInventory(`units.${ingredient.unitCode}`)}`;

  const renderSuggestion = () => {
    if (!suggestion) return null;

    const { reason, sampleDays, suggestedBatches } = suggestion;
    const basis =
      !reason &&
      suggestion.typicalUsage !== null &&
      suggestion.yieldQuantity !== null
        ? tInventory("ingredients.actions.makeBatch.suggestion.basis", {
            stock: formatQuantity(suggestion.inventoryLevel),
            typical: formatQuantity(suggestion.typicalUsage),
            used: formatQuantity(suggestion.usedToday),
            yield: formatQuantity(suggestion.yieldQuantity),
          })
        : null;
    const capped =
      !reason &&
      suggestion.dailyLimitCap !== null &&
      suggestion.typicalUsage !== null &&
      suggestion.dailyLimitCap < suggestion.typicalUsage - suggestion.usedToday
        ? tInventory("ingredients.actions.makeBatch.suggestion.dailyLimitCap", {
            cap: formatQuantity(suggestion.dailyLimitCap),
          })
        : null;
    const expired =
      !reason && suggestion.expiredQuantity > 0
        ? tInventory("ingredients.actions.makeBatch.suggestion.expired", {
            expired: formatQuantity(suggestion.expiredQuantity),
          })
        : null;

    return (
      <Alert severity="info">
        {reason
          ? tInventory(`ingredients.actions.makeBatch.suggestion.${reason}`, {
              days: sampleDays,
            })
          : tInventory("ingredients.actions.makeBatch.suggestion.batches", {
              count: suggestedBatches ?? 0,
            })}
        {basis && <br />}
        {basis}
        {capped && <br />}
        {capped}
        {expired && <br />}
        {expired}
      </Alert>
    );
  };

  const onSubmitHandler = async (values: IngredientBatchForm) => {
    try {
      setDialog({ confirmLoading: true });

      const { data } = await apiClient.POST(
        "/api/organizations/{organizationSlug}/ingredients/{ingredientId}/batches",
        {
          params: {
            header: { "Idempotency-Key": idempotencyKey },
            path: { ingredientId: ingredient.id, organizationSlug },
          },
          body: {
            ...(values.expiresOn && { expiresOn: values.expiresOn }),
            note: values.note || null,
            quantity: values.quantity,
          },
        },
      );

      enqueueSnackbar(
        tInventory("ingredients.actions.makeBatch.success", {
          name: localize(ingredient.name, locale),
        }),
        { variant: "success" },
      );

      closeDialog();

      mutate();
      void mutateCache(suggestionsUrl);
      warnShortfalls(data?.shortfalls ?? []);
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      if (
        (error as FetchError).info?.code === "submissionIdempotencyConflict"
      ) {
        closeDialog();

        mutate();
        void mutateCache(suggestionsUrl);
      } else setDialog({ confirmLoading: false });
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id="ingredient-batch-form" onSubmit={onSubmit}>
      {renderSuggestion()}
      <NumericFormat
        allowNegative={false}
        customInput={TextField}
        decimalScale={3}
        error={!!errors.quantity}
        fullWidth
        helperText={
          errors.quantity?.message ||
          tInventory("ingredients.actions.makeBatch.quantity.helperText")
        }
        isAllowed={({ floatValue }) =>
          floatValue === undefined || floatValue <= 999999999.999
        }
        label={`${tInventory("ingredients.actions.makeBatch.quantity.label")}${tCommon("parenthesisOpen")}${tInventory(`units.${ingredient.unitCode}`)}${tCommon("parenthesisClose")}`}
        onValueChange={({ value }) =>
          setValue("quantity", value, { shouldValidate: isSubmitted })
        }
        placeholder={tInventory(
          "ingredients.actions.makeBatch.quantity.placeholder",
        )}
        required
        thousandSeparator=","
        value={quantity}
        valueIsNumericString
      />
      <DatePicker
        label={`${tInventory("ingredients.actions.makeBatch.expiresOn.label")} ${tCommon("optional")}`}
        onChange={(value) =>
          setValue(
            "expiresOn",
            !value
              ? ""
              : value.isValid()
                ? value.format("YYYY-MM-DD")
                : "Invalid Date",
            { shouldValidate: isSubmitted },
          )
        }
        slotProps={{
          field: { clearable: true },
          textField: {
            error: !!errors.expiresOn,
            fullWidth: true,
            helperText:
              errors.expiresOn?.message ||
              tInventory("ingredients.actions.makeBatch.expiresOn.helperText"),
          },
        }}
        timezone={PLATFORM_TIMEZONE}
        value={expiresOnDate}
      />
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

export default IngredientBatchDialog;
