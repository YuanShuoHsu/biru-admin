"use client";

import { useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";

import {
  type UpdateModifierForm,
  useUpdateModifierFormSchema,
} from "./definitions";

import FormBox from "@/components/FormBox";
import NumberSpinner from "@/components/NumberSpinner";

import { zodResolver } from "@hookform/resolvers/zod";

import { apiClient } from "@/lib/api-client";

import { DialogContentText, MenuItem, TextField } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { itemAvailabilityValues } from "@/types/api";
import type { Modifier } from "@/types/menus";

import { getErrorMessage } from "@/utils/errors";
import { localize } from "@/utils/locale";

interface UpdateModifierDialogProps {
  canWrite: boolean;
  modifier: Modifier;
  mutate: () => void;
}

const UpdateModifierDialog = ({
  canWrite,
  modifier,
  mutate,
}: UpdateModifierDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const locale = useLocale();
  const tCommon = useTranslations("common");
  const tMenus = useTranslations("menus");

  const updateModifierFormSchema = useUpdateModifierFormSchema();
  const {
    control,
    formState: { dirtyFields, errors },
    handleSubmit,
    register,
    setValue,
  } = useForm<UpdateModifierForm>({
    defaultValues: {
      availability: modifier.availability ?? "InStock",
      inventoryLevel: {
        value:
          modifier.inventoryLevel?.value != null
            ? String(modifier.inventoryLevel.value)
            : "",
      },
      dailyLimit:
        modifier.dailyLimit != null ? String(modifier.dailyLimit) : "",
      eligibleQuantity: {
        maxValue:
          modifier.eligibleQuantity?.maxValue != null
            ? String(modifier.eligibleQuantity.maxValue)
            : "",
      },
    },
    resolver: zodResolver(updateModifierFormSchema),
  });

  const inventoryLevel = useWatch({ control, name: "inventoryLevel.value" });
  const dailyLimit = useWatch({ control, name: "dailyLimit" });
  const eligibleQuantityMaxValue = useWatch({
    control,
    name: "eligibleQuantity.maxValue",
  });
  const listingLocked = !canWrite && modifier.availability === "Discontinued";

  const onSubmitHandler = async ({
    availability,
    inventoryLevel,
    dailyLimit,
    eligibleQuantity,
  }: UpdateModifierForm) => {
    if (listingLocked) {
      closeDialog();

      return;
    }

    try {
      setDialog({ confirmLoading: true });

      // 選項內容改在品牌目錄編輯，本店只剩供應狀態；每日限量與限購需 menu:update
      await apiClient.PATCH("/api/modifiers/{modifierId}/availability", {
        params: { path: { modifierId: modifier.id } },
        body: {
          availability,
          ...(dirtyFields.inventoryLevel?.value && {
            inventoryLevel: {
              value: inventoryLevel?.value
                ? Number(inventoryLevel.value)
                : null,
            },
          }),
          ...(canWrite && {
            dailyLimit: dailyLimit ? Number(dailyLimit) : null,
            eligibleQuantity: eligibleQuantity?.maxValue
              ? { maxValue: Number(eligibleQuantity.maxValue) }
              : null,
          }),
        },
      });

      enqueueSnackbar(
        tMenus("modifiers.actions.updateModifier.success", {
          name: localize(modifier.displayName, locale),
        }),
        { variant: "success" },
      );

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
    <FormBox id="update-modifier-form" onSubmit={onSubmit}>
      <DialogContentText>
        {localize(modifier.displayName, locale)}
      </DialogContentText>
      <TextField
        disabled={listingLocked}
        error={!!errors.availability}
        fullWidth
        label={tMenus("availability.label")}
        select
        {...register("availability")}
        defaultValue={modifier.availability ?? "InStock"}
      >
        {itemAvailabilityValues
          .filter(
            (value) => canWrite || value !== "Discontinued" || listingLocked,
          )
          .map((value) => (
            <MenuItem key={value} value={value}>
              {tMenus(`availability.options.${value}`)}
            </MenuItem>
          ))}
      </TextField>
      <NumberSpinner
        clearable
        disabled={listingLocked}
        error={!!errors.inventoryLevel?.value}
        fullWidth
        helperText={errors.inventoryLevel?.value?.message}
        label={`${tMenus(dailyLimit ? "items.offers.inventoryLevel.value.dailyLimitLabel" : "items.offers.inventoryLevel.value.label")} ${tCommon("optional")}`}
        min={0}
        placeholder={tMenus("items.offers.inventoryLevel.value.placeholder")}
        value={inventoryLevel !== "" ? Number(inventoryLevel) : null}
        onValueChange={(value) =>
          setValue("inventoryLevel.value", value != null ? String(value) : "", {
            shouldDirty: true,
          })
        }
      />
      <NumberSpinner
        clearable
        disabled={!canWrite}
        error={!!errors.dailyLimit}
        format={{ maximumFractionDigits: 0 }}
        fullWidth
        helperText={
          errors.dailyLimit?.message ||
          tMenus("items.offers.dailyLimit.helperText")
        }
        label={`${tMenus("items.offers.dailyLimit.label")} ${tCommon("optional")}`}
        max={9999}
        min={1}
        placeholder={tMenus("items.offers.dailyLimit.placeholder")}
        smallStep={1}
        value={dailyLimit ? Number(dailyLimit) : null}
        onValueChange={(value) =>
          setValue("dailyLimit", value != null ? String(value) : "")
        }
      />
      <NumberSpinner
        clearable
        disabled={!canWrite}
        error={!!errors.eligibleQuantity?.maxValue}
        format={{ maximumFractionDigits: 0 }}
        fullWidth
        helperText={
          errors.eligibleQuantity?.maxValue?.message ||
          tMenus("modifiers.eligibleQuantity.maxValue.helperText")
        }
        label={`${tMenus("items.offers.eligibleQuantity.maxValue.label")} ${tCommon("optional")}`}
        max={9999}
        min={1}
        placeholder={tMenus(
          "items.offers.eligibleQuantity.maxValue.placeholder",
        )}
        smallStep={1}
        value={
          eligibleQuantityMaxValue ? Number(eligibleQuantityMaxValue) : null
        }
        onValueChange={(value) =>
          setValue(
            "eligibleQuantity.maxValue",
            value != null ? String(value) : "",
          )
        }
      />
    </FormBox>
  );
};

export default UpdateModifierDialog;
