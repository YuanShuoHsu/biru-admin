"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";
import { NumericFormat } from "react-number-format";

import {
  type UpdateModifierForm,
  useUpdateModifierFormSchema,
} from "./definitions";

import CheckboxesGroup from "@/components/CheckboxesGroup";
import FormBox from "@/components/FormBox";
import NumberSpinner from "@/components/NumberSpinner";

import { zodResolver } from "@hookform/resolvers/zod";

import { apiClient } from "@/lib/api-client";

import { DialogContentText, MenuItem, TextField } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { itemAvailabilityValues } from "@/types/api";
import type { StoreCatalogModifier } from "@/types/catalog";
import type { ApiOrderMode } from "@/types/orderMode";

import { getErrorMessage } from "@/utils/errors";
import type { FetchError } from "@/utils/fetcher";
import { localize } from "@/utils/locale";
import { getStoreOrderModes } from "@/utils/orderModes";

interface UpdateModifierDialogProps {
  canEditPrice: boolean;
  canWrite: boolean;
  driveThruEnabled: boolean;
  modifier: StoreCatalogModifier;
  mutate: () => void;
  organizationSlug: string;
}

const UpdateModifierDialog = ({
  canEditPrice,
  canWrite,
  driveThruEnabled,
  modifier,
  mutate,
  organizationSlug,
}: UpdateModifierDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const locale = useLocale();
  const tCommon = useTranslations("common");
  const tMenus = useTranslations("menus");
  const tOrder = useTranslations("order");

  const { settings } = modifier;
  const name = localize(modifier.displayName, locale);
  const brandPriceAdjustment = modifier.priceAdjustment;

  const updateModifierFormSchema =
    useUpdateModifierFormSchema(driveThruEnabled);
  const {
    control,
    formState: { dirtyFields, errors },
    handleSubmit,
    register,
    setError,
    setValue,
  } = useForm<UpdateModifierForm>({
    defaultValues: {
      availableModes: settings.availableModes,
      priceAdjustment: settings.priceAdjustment ?? "",
      availability: settings.availability,
      inventoryLevel: {
        value:
          settings.inventoryLevel?.value != null
            ? String(settings.inventoryLevel.value)
            : "",
      },
      dailyLimit:
        settings.dailyLimit != null ? String(settings.dailyLimit) : "",
      eligibleQuantity: {
        maxValue:
          settings.eligibleQuantity?.maxValue != null
            ? String(settings.eligibleQuantity.maxValue)
            : "",
      },
    },
    resolver: zodResolver(updateModifierFormSchema),
  });

  const availability = useWatch({ control, name: "availability" });
  const availableModes = useWatch({ control, name: "availableModes" });
  const priceAdjustment = useWatch({ control, name: "priceAdjustment" });
  const inventoryLevel = useWatch({ control, name: "inventoryLevel.value" });
  const dailyLimit = useWatch({ control, name: "dailyLimit" });
  const eligibleQuantityMaxValue = useWatch({
    control,
    name: "eligibleQuantity.maxValue",
  });
  const listingLocked = !canWrite && settings.availability === "Discontinued";

  const onSubmitHandler = async ({
    availability,
    availableModes,
    dailyLimit,
    eligibleQuantity,
    inventoryLevel,
    priceAdjustment,
  }: UpdateModifierForm) => {
    const isPriceDirty = canEditPrice && !!dirtyFields.priceAdjustment;
    const isSettingsDirty =
      canWrite && (!!dirtyFields.availableModes || isPriceDirty);
    const isSupplyDirty =
      !!dirtyFields.availability ||
      !!dirtyFields.dailyLimit ||
      !!dirtyFields.eligibleQuantity ||
      !!dirtyFields.inventoryLevel;

    if (listingLocked || (!isSettingsDirty && !isSupplyDirty)) {
      closeDialog();

      return;
    }

    const path = { catalogModifierId: modifier.id, organizationSlug };

    try {
      setDialog({ confirmLoading: true });

      if (isSettingsDirty)
        await apiClient.PUT(
          "/api/organizations/{organizationSlug}/catalog-modifiers/{catalogModifierId}/settings",
          {
            params: { path },
            body: {
              ...(dirtyFields.availableModes && { availableModes }),
              ...(isPriceDirty && { priceAdjustment: priceAdjustment || null }),
            },
          },
        );

      // 每日限量與限購需 menu:update，只有 itemAvailability 的角色不能送
      if (isSupplyDirty)
        await apiClient.PUT(
          "/api/organizations/{organizationSlug}/catalog-modifiers/{catalogModifierId}/availability",
          {
            params: { path },
            body: {
              ...(dirtyFields.availability && { availability }),
              ...(dirtyFields.inventoryLevel?.value && {
                inventoryLevel: {
                  value: inventoryLevel?.value
                    ? Number(inventoryLevel.value)
                    : null,
                },
              }),
              ...(canWrite &&
                dirtyFields.dailyLimit && {
                  dailyLimit: dailyLimit ? Number(dailyLimit) : null,
                }),
              ...(canWrite &&
                dirtyFields.eligibleQuantity && {
                  eligibleQuantity: eligibleQuantity?.maxValue
                    ? { maxValue: Number(eligibleQuantity.maxValue) }
                    : null,
                }),
            },
          },
        );

      enqueueSnackbar(
        tMenus("modifiers.actions.updateModifier.success", { name }),
        { variant: "success" },
      );

      closeDialog();

      mutate();
    } catch (error) {
      if ((error as FetchError).info?.code === "inStockInventoryRequired")
        setError("inventoryLevel.value", {
          message: getErrorMessage(error),
        });
      else enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      setDialog({ confirmLoading: false });
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id="update-modifier-form" onSubmit={onSubmit}>
      <DialogContentText>{name}</DialogContentText>
      <CheckboxesGroup
        disabled={!canWrite}
        error={!!errors.availableModes}
        fullWidth
        helperText={
          errors.availableModes?.message || tMenus("availableModes.helperText")
        }
        label={tMenus("availableModes.label")}
        onChange={(event, value) =>
          setValue("availableModes", value as ApiOrderMode[], {
            shouldDirty: true,
          })
        }
        options={getStoreOrderModes(driveThruEnabled).map((value) => ({
          children: null,
          label: tOrder(`mode.${value}.label`),
          value,
        }))}
        required
        value={availableModes}
      />
      <NumericFormat
        allowNegative={false}
        customInput={TextField}
        decimalScale={2}
        disabled={!canEditPrice}
        error={!!errors.priceAdjustment}
        fullWidth
        helperText={
          errors.priceAdjustment?.message ||
          (canEditPrice
            ? tMenus("modifiers.priceAdjustment.helperText", {
                hasBrandPrice: String(brandPriceAdjustment != null),
                price: format.number(Number(brandPriceAdjustment ?? 0)),
              })
            : canWrite
              ? tMenus("listings.priceSetByBrand")
              : undefined)
        }
        isAllowed={({ floatValue }) =>
          floatValue === undefined || floatValue <= 99999999.99
        }
        label={`${tMenus("modifiers.priceAdjustment.label")} ${tCommon("optional")}`}
        name="priceAdjustment"
        onValueChange={({ value }) =>
          setValue("priceAdjustment", value, { shouldDirty: true })
        }
        placeholder={tMenus("modifiers.priceAdjustment.placeholder")}
        thousandSeparator=","
        value={priceAdjustment}
        valueIsNumericString
      />
      <TextField
        {...register("availability")}
        disabled={listingLocked}
        error={!!errors.availability}
        fullWidth
        helperText={
          errors.availability?.message ||
          (settings.autoSoldOut && availability === "SoldOut"
            ? tMenus("availability.autoSoldOutHint")
            : undefined)
        }
        label={tMenus("availability.label")}
        select
        value={availability}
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
          setValue("dailyLimit", value != null ? String(value) : "", {
            shouldDirty: true,
          })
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
            { shouldDirty: true },
          )
        }
      />
    </FormBox>
  );
};

export default UpdateModifierDialog;
