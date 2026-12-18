"use client";

import { useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";

import {
  type UpdateModifierForm,
  useUpdateModifierFormSchema,
} from "./definitions";

import CheckboxesGroup from "@/components/CheckboxesGroup";
import FormBox from "@/components/FormBox";
import LocalizedTextFields from "@/components/LocalizedTextFields";
import NumberSpinner from "@/components/NumberSpinner";
import UploadAvatars from "@/components/UploadAvatars";

import { zodResolver } from "@hookform/resolvers/zod";

import { useUploadAvatarSrc } from "@/hooks/useUploadAvatarSrc";

import { apiClient } from "@/lib/api-client";

import { MenuItem, TextField } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { itemAvailabilityValues, orderModeValues } from "@/types/api";
import type { Modifier } from "@/types/menus";
import type { ApiOrderMode } from "@/types/orderMode";

import { getErrorMessage } from "@/utils/errors";
import { uploadImage } from "@/utils/images";
import { localize } from "@/utils/locale";

interface UpdateModifierDialogProps {
  canWrite: boolean;
  modifier: Modifier;
  mutate: () => void;
  organizationSlug: string;
}

const UpdateModifierDialog = ({
  canWrite,
  modifier,
  mutate,
  organizationSlug,
}: UpdateModifierDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const locale = useLocale();
  const tCommon = useTranslations("common");
  const tMenus = useTranslations("menus");
  const tOrder = useTranslations("order");

  const uploadKey = `update-modifier-image-${modifier.id}`;
  const imageSrc = useUploadAvatarSrc(uploadKey, modifier.imageUrl);

  const updateModifierFormSchema = useUpdateModifierFormSchema();
  const {
    control,
    formState: { dirtyFields, errors },
    handleSubmit,
    register,
    setValue,
  } = useForm<UpdateModifierForm>({
    defaultValues: {
      displayName: modifier.displayName ?? {},
      priceAdjustment: modifier.priceAdjustment ?? "",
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
      availableModes: modifier.availableModes,
    },
    resolver: zodResolver(updateModifierFormSchema),
  });

  const displayNameValue = useWatch({ control, name: "displayName" });
  const priceAdjustment = useWatch({ control, name: "priceAdjustment" });
  const availableModes = useWatch({ control, name: "availableModes" });
  const inventoryLevel = useWatch({ control, name: "inventoryLevel.value" });
  const dailyLimit = useWatch({ control, name: "dailyLimit" });
  const eligibleQuantityMaxValue = useWatch({
    control,
    name: "eligibleQuantity.maxValue",
  });
  const listingLocked = !canWrite && modifier.availability === "Discontinued";

  const onSubmitHandler = async ({
    displayName,
    priceAdjustment,
    availability,
    inventoryLevel,
    dailyLimit,
    eligibleQuantity,
    availableModes,
  }: UpdateModifierForm) => {
    if (listingLocked) {
      closeDialog();

      return;
    }

    try {
      setDialog({ confirmLoading: true });

      // 只有 itemAvailability 權限時打窄端點，整包 PATCH 會被後端的 menu:update 擋掉
      if (canWrite) {
        await apiClient.PATCH("/api/modifiers/{modifierId}", {
          params: { path: { modifierId: modifier.id } },
          body: {
            displayName,
            ...(imageSrc !== (modifier.imageUrl || null) && {
              image:
                imageSrc &&
                (await uploadImage(
                  `/api/organizations/${organizationSlug}/images/modifier`,
                  imageSrc,
                )),
            }),
            priceAdjustment: priceAdjustment?.trim() ? priceAdjustment : null,
            ...(availability && { availability }),
            ...(dirtyFields.inventoryLevel?.value && {
              inventoryLevel: {
                value: inventoryLevel?.value
                  ? Number(inventoryLevel.value)
                  : null,
              },
            }),
            dailyLimit: dailyLimit ? Number(dailyLimit) : null,
            eligibleQuantity: eligibleQuantity?.maxValue
              ? { maxValue: Number(eligibleQuantity.maxValue) }
              : null,
            availableModes,
          },
        });
      } else {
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
          },
        });
      }

      enqueueSnackbar(
        tMenus("modifiers.actions.updateModifier.success", {
          name: localize(displayName, locale),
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
      <UploadAvatars
        aspectRatio="16/9"
        disabled={!canWrite}
        fullWidth
        initialSrc={modifier.imageUrl}
        shape="square"
        uploadKey={uploadKey}
      />
      <LocalizedTextFields
        fields={(lang) => [
          {
            disabled: !canWrite,
            error: !!errors.displayName?.[lang],
            fullWidth: true,
            helperText: errors.displayName?.[lang]?.message,
            label: tMenus("modifiers.displayName.label"),
            onChange: (event) =>
              setValue("displayName", {
                ...displayNameValue,
                [lang]: event.target.value,
              }),
            placeholder: tMenus("modifiers.displayName.placeholder"),
            required: true,
            value: displayNameValue?.[lang] || "",
          },
        ]}
      />
      <NumberSpinner
        clearable
        disabled={!canWrite}
        error={!!errors.priceAdjustment}
        fullWidth
        helperText={errors.priceAdjustment?.message}
        label={`${tMenus("modifiers.priceAdjustment.label")} ${tCommon("optional")}`}
        min={0}
        placeholder={tMenus("modifiers.priceAdjustment.placeholder")}
        step={1}
        value={priceAdjustment ? Number(priceAdjustment) : null}
        onValueChange={(value) =>
          setValue("priceAdjustment", value != null ? String(value) : "")
        }
      />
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
      <CheckboxesGroup
        disabled={!canWrite}
        error={!!errors.availableModes}
        fullWidth
        helperText={
          errors.availableModes?.message || tMenus("availableModes.helperText")
        }
        label={tMenus("availableModes.label")}
        onChange={(event, value) =>
          setValue("availableModes", value as ApiOrderMode[])
        }
        options={orderModeValues.map((value) => ({
          children: null,
          label: tOrder(`mode.${value}.label`),
          value,
        }))}
        required
        value={availableModes}
      />
    </FormBox>
  );
};

export default UpdateModifierDialog;
