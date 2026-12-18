"use client";

import dayjs from "dayjs";
import { useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";
import { NumericFormat } from "react-number-format";

import { type MenuItemForm, useMenuItemFormSchema } from "../definitions";

import CheckboxesGroup from "@/components/CheckboxesGroup";
import KitchenStationField from "@/app/[locale]/(app)/(dashboard)/menus/KitchenStationField";

import FormBox from "@/components/FormBox";
import LocalizedTextFields from "@/components/LocalizedTextFields";
import NumberSpinner from "@/components/NumberSpinner";
import OpeningHoursField from "@/components/OpeningHoursField";
import UploadAvatars from "@/components/UploadAvatars";

import { SERVING_TEMPERATURE_OF_LEVEL } from "@/constants/menus";
import {
  getPickupMaxLeadMinutes,
  PICKUP_MAX_ADVANCE_DAYS,
} from "@/constants/pickup";

import { zodResolver } from "@hookform/resolvers/zod";

import { useUploadAvatarSrc } from "@/hooks/useUploadAvatarSrc";

import { apiClient } from "@/lib/api-client";

import { Chip, Divider, Grid, MenuItem, TextField } from "@mui/material";
import { styled } from "@mui/material/styles";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";

import { useDialogStore } from "@/providers/dialog-store-provider";

import {
  itemAvailabilityValues,
  orderModeValues,
  servingTemperatureLevelValues,
  servingTemperatureValues,
  sweetnessLevelValues,
  sweetnessValues,
} from "@/types/api";
import type {
  MenuItem as MenuItemType,
  ServingTemperature,
  ServingTemperatureLevel,
  SweetnessLevel,
} from "@/types/menus";
import type { ApiOrderMode } from "@/types/orderMode";

import { getErrorMessage } from "@/utils/errors";
import { uploadImage } from "@/utils/images";
import { localize } from "@/utils/locale";
import { storeDateOf } from "@/utils/menus";

const StyledGrid = styled(Grid)({
  width: "100%",
  alignItems: "flex-end",
});

const toFormDate = (value?: string): string =>
  value ? (storeDateOf(value) ?? value) : "";

interface UpdateMenuItemDialogProps {
  canWrite: boolean;
  item: MenuItemType;
  mutate: () => void;
  openingHours?: string | null;
  organizationSlug: string;
}

const UpdateMenuItemDialog = ({
  canWrite,
  item,
  mutate,
  openingHours,
  organizationSlug,
}: UpdateMenuItemDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const locale = useLocale();
  const tCommon = useTranslations("common");
  const tMenus = useTranslations("menus");
  const tOrder = useTranslations("order");

  const uploadKey = `update-menu-item-image-${item.id}`;
  const imageSrc = useUploadAvatarSrc(uploadKey, item.imageUrl);

  const updateMenuItemFormSchema = useMenuItemFormSchema();
  const {
    control,
    formState: { dirtyFields, errors },
    handleSubmit,
    register,
    setValue,
  } = useForm<MenuItemForm>({
    defaultValues: {
      name: item.name,
      description: item.description || {},
      availableModes: item.availableModes,
      servingTemperatures: item.servingTemperatures,
      sweetness: item.sweetness,
      fixedSweetnessLevel: item.fixedSweetnessLevel || null,
      recommendedServingTemperatureLevel:
        item.recommendedServingTemperatureLevel || null,
      recommendedSweetnessLevel: item.recommendedSweetnessLevel || null,
      kitchenStationId: item.kitchenStationId,
      offer: {
        price: item.offer?.price || "",
        availability: item.offer?.availability || "InStock",
        availableHours: item.offer?.availableHours || "",
        inventoryLevel: {
          value:
            item.offer?.inventoryLevel?.value != null
              ? String(item.offer.inventoryLevel.value)
              : "",
          unitText: item.offer?.inventoryLevel?.unitText || "",
        },
        dailyLimit:
          item.offer?.dailyLimit != null ? String(item.offer.dailyLimit) : "",
        eligibleQuantity: {
          maxValue:
            item.offer?.eligibleQuantity?.maxValue != null
              ? String(item.offer.eligibleQuantity.maxValue)
              : "",
        },
        deliveryLeadTimeMinutes:
          item.offer?.deliveryLeadTimeMinutes != null
            ? String(item.offer.deliveryLeadTimeMinutes)
            : "",
        priceSpecification: {
          price: item.offer?.priceSpecification?.price || "",
          validFrom: toFormDate(item.offer?.priceSpecification?.validFrom),
          validThrough: toFormDate(
            item.offer?.priceSpecification?.validThrough,
          ),
        },
      },
    },
    resolver: zodResolver(updateMenuItemFormSchema),
  });

  const nameValue = useWatch({ control, name: "name" });
  const description = useWatch({ control, name: "description" });
  const price = useWatch({ control, name: "offer.price" });
  const priceSpecificationPrice = useWatch({
    control,
    name: "offer.priceSpecification.price",
  });
  const availability = useWatch({ control, name: "offer.availability" });
  const listingLocked =
    !canWrite && (!item.offer || item.offer.availability === "Discontinued");
  const availableHours = useWatch({ control, name: "offer.availableHours" });
  const availableModes = useWatch({ control, name: "availableModes" });
  const servingTemperatures = useWatch({
    control,
    name: "servingTemperatures",
  });
  const sweetness = useWatch({ control, name: "sweetness" });
  const fixedSweetnessLevel = useWatch({
    control,
    name: "fixedSweetnessLevel",
  });
  const recommendedServingTemperatureLevel = useWatch({
    control,
    name: "recommendedServingTemperatureLevel",
  });
  const recommendedSweetnessLevel = useWatch({
    control,
    name: "recommendedSweetnessLevel",
  });
  const kitchenStationId = useWatch({
    control,
    name: "kitchenStationId",
  });
  const deliveryLeadTimeMinutes = useWatch({
    control,
    name: "offer.deliveryLeadTimeMinutes",
  });
  const inventoryLevel = useWatch({
    control,
    name: "offer.inventoryLevel.value",
  });
  const dailyLimit = useWatch({ control, name: "offer.dailyLimit" });
  const eligibleQuantityMaxValue = useWatch({
    control,
    name: "offer.eligibleQuantity.maxValue",
  });
  const priceSpecificationValidFrom = useWatch({
    control,
    name: "offer.priceSpecification.validFrom",
  });
  const priceSpecificationValidThrough = useWatch({
    control,
    name: "offer.priceSpecification.validThrough",
  });

  const onSubmitHandler = async ({
    name,
    description,
    availableModes,
    servingTemperatures,
    recommendedServingTemperatureLevel,
    sweetness,
    fixedSweetnessLevel,
    recommendedSweetnessLevel,
    kitchenStationId,
    offer,
  }: MenuItemForm) => {
    if (listingLocked) {
      closeDialog();

      return;
    }

    try {
      setDialog({ confirmLoading: true });

      if (!canWrite && item.offer) {
        await apiClient.PATCH("/api/offers/{offerId}/availability", {
          params: { path: { offerId: item.offer.id } },
          body: {
            availability: offer?.availability,
            ...(dirtyFields.offer?.inventoryLevel?.value && {
              inventoryLevel: {
                value: offer?.inventoryLevel?.value
                  ? Number(offer.inventoryLevel.value)
                  : null,
              },
            }),
          },
        });

        enqueueSnackbar(
          tMenus("items.actions.updateItem.success", {
            name: localize(name, locale),
          }),
          { variant: "success" },
        );

        closeDialog();

        mutate();

        return;
      }

      await apiClient.PATCH("/api/menu-items/{menuItemId}", {
        params: { path: { menuItemId: item.id } },
        body: {
          name,
          description,
          ...(imageSrc !== (item.imageUrl || null) && {
            image:
              imageSrc &&
              (await uploadImage(
                `/api/organizations/${organizationSlug}/images/menuItem`,
                imageSrc,
              )),
          }),
          availableModes,
          servingTemperatures,
          recommendedServingTemperatureLevel,
          sweetness,
          fixedSweetnessLevel:
            sweetness === "Fixed" ? fixedSweetnessLevel : null,
          recommendedSweetnessLevel:
            sweetness === "Adjustable" ? recommendedSweetnessLevel : null,
          kitchenStationId,
          offer: {
            price: offer?.price,
            availability: offer?.availability,
            availableHours: offer?.availableHours || null,
            deliveryLeadTimeMinutes: offer?.deliveryLeadTimeMinutes
              ? Number(offer.deliveryLeadTimeMinutes)
              : null,
            ...(dirtyFields.offer?.inventoryLevel && {
              inventoryLevel: {
                ...(dirtyFields.offer.inventoryLevel.value && {
                  value: offer?.inventoryLevel?.value
                    ? Number(offer.inventoryLevel.value)
                    : null,
                }),
                ...(dirtyFields.offer.inventoryLevel.unitText && {
                  unitText: offer?.inventoryLevel?.unitText || null,
                }),
              },
            }),
            dailyLimit: offer?.dailyLimit ? Number(offer.dailyLimit) : null,
            eligibleQuantity: offer?.eligibleQuantity?.maxValue
              ? { maxValue: Number(offer.eligibleQuantity.maxValue) }
              : null,
            priceSpecification: offer?.priceSpecification?.price
              ? {
                  price: offer.priceSpecification.price,
                  ...(offer.priceSpecification.validFrom && {
                    validFrom: offer.priceSpecification.validFrom,
                  }),
                  ...(offer.priceSpecification.validThrough && {
                    validThrough: offer.priceSpecification.validThrough,
                  }),
                }
              : null,
          },
        },
      });

      enqueueSnackbar(
        tMenus("items.actions.updateItem.success", {
          name: localize(name, locale),
        }),
        {
          variant: "success",
        },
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
    <FormBox id="update-menu-item-form" onSubmit={onSubmit}>
      <UploadAvatars
        aspectRatio="16/9"
        disabled={!canWrite}
        fullWidth
        initialSrc={item.imageUrl}
        shape="square"
        uploadKey={uploadKey}
      />
      <LocalizedTextFields
        fields={(lang) => [
          {
            disabled: !canWrite,
            error: !!errors.name?.[lang],
            fullWidth: true,
            helperText: errors.name?.[lang]?.message,
            label: tMenus("items.name.label"),
            onChange: (event) =>
              setValue("name", { ...nameValue, [lang]: event.target.value }),
            placeholder: tMenus("items.name.placeholder"),
            required: true,
            value: nameValue?.[lang] || "",
          },
          {
            disabled: !canWrite,
            error: !!errors.description?.[lang],
            fullWidth: true,
            helperText: errors.description?.[lang]?.message,
            label: `${tMenus("items.description.label")} ${tCommon("optional")}`,
            maxRows: 4,
            multiline: true,
            onChange: (event) =>
              setValue("description", {
                ...description,
                [lang]: event.target.value,
              }),
            placeholder: tMenus("items.description.placeholder"),
            slotProps: { htmlInput: { maxLength: 160 } },
            value: description?.[lang] || "",
          },
        ]}
      />
      <CheckboxesGroup
        disabled={!canWrite}
        error={!!errors.servingTemperatures}
        fullWidth
        helperText={
          errors.servingTemperatures?.message ||
          tMenus("items.servingTemperatures.helperText")
        }
        label={`${tMenus("items.servingTemperatures.label")} ${tCommon("optional")}`}
        onChange={(event, value) => {
          const next = value as ServingTemperature[];

          setValue("servingTemperatures", next);

          if (
            recommendedServingTemperatureLevel &&
            !next.includes(
              SERVING_TEMPERATURE_OF_LEVEL[recommendedServingTemperatureLevel],
            )
          )
            setValue("recommendedServingTemperatureLevel", null);
        }}
        options={servingTemperatureValues.map((value) => ({
          children: null,
          label: tMenus(`items.servingTemperatures.options.${value}`),
          value,
        }))}
        value={servingTemperatures}
      />
      {servingTemperatures.length > 0 && (
        <TextField
          disabled={!canWrite}
          error={!!errors.recommendedServingTemperatureLevel}
          fullWidth
          helperText={
            errors.recommendedServingTemperatureLevel?.message ||
            tMenus("items.recommendedServingTemperatureLevel.helperText")
          }
          label={`${tMenus("items.recommendedServingTemperatureLevel.label")} ${tCommon("optional")}`}
          onChange={(event) =>
            setValue(
              "recommendedServingTemperatureLevel",
              (event.target.value || null) as ServingTemperatureLevel | null,
            )
          }
          select
          slotProps={{
            inputLabel: { shrink: true },
            select: {
              displayEmpty: true,
              renderValue: () =>
                recommendedServingTemperatureLevel ? (
                  tOrder(
                    `menuItem.servingTemperatureLevels.${recommendedServingTemperatureLevel}`,
                  )
                ) : (
                  <em>
                    {tMenus(
                      "items.recommendedServingTemperatureLevel.placeholder",
                    )}
                  </em>
                ),
            },
          }}
          value={recommendedServingTemperatureLevel || ""}
        >
          <MenuItem value="">
            <em>
              {tMenus("items.recommendedServingTemperatureLevel.placeholder")}
            </em>
          </MenuItem>
          {servingTemperatureLevelValues
            .filter((value) =>
              servingTemperatures.includes(SERVING_TEMPERATURE_OF_LEVEL[value]),
            )
            .map((value) => (
              <MenuItem key={value} value={value}>
                {tOrder(`menuItem.servingTemperatureLevels.${value}`)}
              </MenuItem>
            ))}
        </TextField>
      )}
      <TextField
        {...register("sweetness")}
        disabled={!canWrite}
        error={!!errors.sweetness}
        fullWidth
        helperText={
          errors.sweetness?.message || tMenus("items.sweetness.helperText")
        }
        label={tMenus("items.sweetness.label")}
        required
        select
        value={sweetness}
      >
        {sweetnessValues.map((value) => (
          <MenuItem key={value} value={value}>
            {tMenus(`items.sweetness.options.${value}`)}
          </MenuItem>
        ))}
      </TextField>
      {sweetness === "Fixed" && (
        <TextField
          {...register("fixedSweetnessLevel")}
          disabled={!canWrite}
          error={!!errors.fixedSweetnessLevel}
          fullWidth
          helperText={errors.fixedSweetnessLevel?.message}
          label={tMenus("items.fixedSweetnessLevel.label")}
          required
          select
          slotProps={{
            inputLabel: { shrink: true },
            select: {
              displayEmpty: true,
              renderValue: () =>
                fixedSweetnessLevel ? (
                  tOrder(`menuItem.sweetnessLevels.${fixedSweetnessLevel}`)
                ) : (
                  <em>{tMenus("items.fixedSweetnessLevel.placeholder")}</em>
                ),
            },
          }}
          value={fixedSweetnessLevel || ""}
        >
          <MenuItem disabled value="">
            <em>{tMenus("items.fixedSweetnessLevel.placeholder")}</em>
          </MenuItem>
          {sweetnessLevelValues.map((value) => (
            <MenuItem key={value} value={value}>
              {tOrder(`menuItem.sweetnessLevels.${value}`)}
            </MenuItem>
          ))}
        </TextField>
      )}
      {sweetness === "Adjustable" && (
        <TextField
          disabled={!canWrite}
          error={!!errors.recommendedSweetnessLevel}
          fullWidth
          helperText={
            errors.recommendedSweetnessLevel?.message ||
            tMenus("items.recommendedSweetnessLevel.helperText")
          }
          label={`${tMenus("items.recommendedSweetnessLevel.label")} ${tCommon("optional")}`}
          onChange={(event) =>
            setValue(
              "recommendedSweetnessLevel",
              (event.target.value || null) as SweetnessLevel | null,
            )
          }
          select
          slotProps={{
            inputLabel: { shrink: true },
            select: {
              displayEmpty: true,
              renderValue: () =>
                recommendedSweetnessLevel ? (
                  tOrder(
                    `menuItem.sweetnessLevels.${recommendedSweetnessLevel}`,
                  )
                ) : (
                  <em>
                    {tMenus("items.recommendedSweetnessLevel.placeholder")}
                  </em>
                ),
            },
          }}
          value={recommendedSweetnessLevel || ""}
        >
          <MenuItem value="">
            <em>{tMenus("items.recommendedSweetnessLevel.placeholder")}</em>
          </MenuItem>
          {sweetnessLevelValues.map((value) => (
            <MenuItem key={value} value={value}>
              {tOrder(`menuItem.sweetnessLevels.${value}`)}
            </MenuItem>
          ))}
        </TextField>
      )}
      <KitchenStationField
        disabled={!canWrite}
        onChange={(value) => setValue("kitchenStationId", value)}
        scope="item"
        value={kitchenStationId}
      />
      <Divider flexItem>
        <Chip label={tMenus("items.offers.label")} size="small" />
      </Divider>
      <NumericFormat
        allowNegative={false}
        customInput={TextField}
        decimalScale={2}
        disabled={!canWrite}
        error={!!errors.offer?.price}
        fullWidth
        helperText={errors.offer?.price?.message}
        isAllowed={({ floatValue }) =>
          floatValue === undefined || floatValue <= 99999999.99
        }
        label={tMenus("items.offers.price.label")}
        name="offer.price"
        onBlur={register("offer.price").onBlur}
        onValueChange={({ value }) => setValue("offer.price", value)}
        placeholder={tMenus("items.offers.price.placeholder")}
        required
        thousandSeparator=","
        value={price}
        valueIsNumericString
      />
      <TextField
        {...register("offer.availability")}
        disabled={listingLocked}
        error={!!errors.offer?.availability}
        fullWidth
        helperText={
          errors.offer?.availability?.message ||
          (item.offer?.autoSoldOut && availability === "SoldOut"
            ? tMenus("availability.autoSoldOutHint")
            : undefined)
        }
        label={tMenus("availability.label")}
        required
        select
        slotProps={{
          inputLabel: { shrink: true },
          select: {
            displayEmpty: true,
            renderValue: () =>
              availability ? (
                tMenus(`availability.options.${availability}`)
              ) : (
                <em>{tMenus("availability.placeholder")}</em>
              ),
          },
        }}
        value={availability}
      >
        <MenuItem disabled value="">
          <em>{tMenus("availability.placeholder")}</em>
        </MenuItem>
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
      <StyledGrid container spacing={2}>
        <Grid size={{ xs: 12 }}>
          <NumericFormat
            allowNegative={false}
            customInput={TextField}
            decimalScale={2}
            disabled={!canWrite}
            error={!!errors.offer?.priceSpecification?.price}
            fullWidth
            helperText={errors.offer?.priceSpecification?.price?.message}
            isAllowed={({ floatValue }) =>
              floatValue === undefined || floatValue <= 99999999.99
            }
            label={`${tMenus("items.offers.priceSpecification.price.label")} ${tCommon("optional")}`}
            name="offer.priceSpecification.price"
            onBlur={register("offer.priceSpecification.price").onBlur}
            onValueChange={({ value }) =>
              setValue("offer.priceSpecification.price", value)
            }
            placeholder={tMenus(
              "items.offers.priceSpecification.price.placeholder",
            )}
            thousandSeparator=","
            value={priceSpecificationPrice}
            valueIsNumericString
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <DatePicker
            disabled={!canWrite}
            label={`${tMenus("items.offers.priceSpecification.validFrom.label")} ${tCommon("optional")}`}
            maxDate={
              priceSpecificationValidThrough
                ? dayjs(priceSpecificationValidThrough)
                : undefined
            }
            slotProps={{
              field: { clearable: true },
              textField: {
                error: !!errors.offer?.priceSpecification?.validFrom,
                fullWidth: true,
                helperText:
                  errors.offer?.priceSpecification?.validFrom?.message,
              },
            }}
            value={
              priceSpecificationValidFrom
                ? dayjs(priceSpecificationValidFrom)
                : null
            }
            {...register("offer.priceSpecification.validFrom")}
            onChange={(date) =>
              setValue(
                "offer.priceSpecification.validFrom",
                date ? date.format("YYYY-MM-DD") : "",
              )
            }
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <DatePicker
            disabled={!canWrite}
            label={`${tMenus("items.offers.priceSpecification.validThrough.label")} ${tCommon("optional")}`}
            minDate={
              priceSpecificationValidFrom
                ? dayjs(priceSpecificationValidFrom)
                : undefined
            }
            slotProps={{
              field: { clearable: true },
              textField: {
                error: !!errors.offer?.priceSpecification?.validThrough,
                fullWidth: true,
                helperText:
                  errors.offer?.priceSpecification?.validThrough?.message,
              },
            }}
            value={
              priceSpecificationValidThrough
                ? dayjs(priceSpecificationValidThrough)
                : null
            }
            {...register("offer.priceSpecification.validThrough")}
            onChange={(date) =>
              setValue(
                "offer.priceSpecification.validThrough",
                date ? date.format("YYYY-MM-DD") : "",
              )
            }
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <NumberSpinner
            clearable
            disabled={listingLocked}
            error={!!errors.offer?.inventoryLevel?.value}
            fullWidth
            helperText={errors.offer?.inventoryLevel?.value?.message}
            label={`${tMenus(dailyLimit ? "items.offers.inventoryLevel.value.dailyLimitLabel" : "items.offers.inventoryLevel.value.label")} ${tCommon("optional")}`}
            min={0}
            placeholder={tMenus(
              "items.offers.inventoryLevel.value.placeholder",
            )}
            value={inventoryLevel !== "" ? Number(inventoryLevel) : null}
            onValueChange={(value) =>
              setValue(
                "offer.inventoryLevel.value",
                value != null ? String(value) : "",
                { shouldDirty: true },
              )
            }
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField
            disabled={!canWrite}
            error={!!errors.offer?.inventoryLevel?.unitText}
            fullWidth
            helperText={errors.offer?.inventoryLevel?.unitText?.message}
            label={`${tMenus("items.offers.inventoryLevel.unitText.label")} ${tCommon("optional")}`}
            placeholder={tMenus(
              "items.offers.inventoryLevel.unitText.placeholder",
            )}
            {...register("offer.inventoryLevel.unitText")}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <NumberSpinner
            clearable
            disabled={!canWrite}
            error={!!errors.offer?.dailyLimit}
            format={{ maximumFractionDigits: 0 }}
            fullWidth
            helperText={
              errors.offer?.dailyLimit?.message ||
              tMenus("items.offers.dailyLimit.helperText")
            }
            label={`${tMenus("items.offers.dailyLimit.label")} ${tCommon("optional")}`}
            max={9999}
            min={1}
            placeholder={tMenus("items.offers.dailyLimit.placeholder")}
            smallStep={1}
            value={dailyLimit ? Number(dailyLimit) : null}
            onValueChange={(value) =>
              setValue("offer.dailyLimit", value != null ? String(value) : "")
            }
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <NumberSpinner
            clearable
            disabled={!canWrite}
            error={!!errors.offer?.eligibleQuantity?.maxValue}
            format={{ maximumFractionDigits: 0 }}
            fullWidth
            helperText={
              errors.offer?.eligibleQuantity?.maxValue?.message ||
              tMenus("items.offers.eligibleQuantity.maxValue.helperText")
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
                "offer.eligibleQuantity.maxValue",
                value != null ? String(value) : "",
              )
            }
          />
        </Grid>
        <Grid size={{ xs: 12 }}>
          <NumberSpinner
            clearable
            disabled={!canWrite}
            error={!!errors.offer?.deliveryLeadTimeMinutes}
            format={{ maximumFractionDigits: 0 }}
            fullWidth
            helperText={errors.offer?.deliveryLeadTimeMinutes?.message}
            label={`${tMenus("items.offers.deliveryLeadTimeMinutes.label")}${tCommon("parenthesisOpen")}${tMenus("items.offers.deliveryLeadTimeMinutes.unit")}${tCommon("parenthesisClose")} ${tCommon("optional")}`}
            max={getPickupMaxLeadMinutes(PICKUP_MAX_ADVANCE_DAYS)}
            min={0}
            placeholder={tMenus(
              "items.offers.deliveryLeadTimeMinutes.placeholder",
            )}
            smallStep={1}
            value={
              deliveryLeadTimeMinutes !== ""
                ? Number(deliveryLeadTimeMinutes)
                : null
            }
            onValueChange={(value) =>
              setValue(
                "offer.deliveryLeadTimeMinutes",
                value != null ? String(value) : "",
              )
            }
          />
        </Grid>
      </StyledGrid>
      <OpeningHoursField
        disabled={!canWrite}
        error={!!errors.offer?.availableHours}
        fullWidth
        label={`${tMenus("items.offers.availableHours.label")} ${tCommon("optional")}`}
        onChange={(value) => setValue("offer.availableHours", value)}
        openingHours={openingHours}
        value={availableHours}
      />
    </FormBox>
  );
};

export default UpdateMenuItemDialog;
