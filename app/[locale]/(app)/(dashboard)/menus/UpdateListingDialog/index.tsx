"use client";

import dayjs from "dayjs";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";
import { NumericFormat } from "react-number-format";

import { type ListingForm, useListingFormSchema } from "./definitions";

import KitchenStationField from "@/app/[locale]/(app)/(dashboard)/menus/KitchenStationField";

import CheckboxesGroup from "@/components/CheckboxesGroup";
import FormBox from "@/components/FormBox";
import NumberSpinner from "@/components/NumberSpinner";
import OpeningHoursField from "@/components/OpeningHoursField";

import {
  getPickupMaxLeadMinutes,
  PICKUP_MAX_ADVANCE_DAYS,
} from "@/constants/pickup";

import { zodResolver } from "@hookform/resolvers/zod";

import { apiClient } from "@/lib/api-client";

import {
  Chip,
  DialogContentText,
  Divider,
  Grid,
  MenuItem,
  TextField,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { itemAvailabilityValues, orderModeValues } from "@/types/api";
import type { StoreCatalogItem } from "@/types/catalog";
import type { MenuItem as MenuItemType } from "@/types/menus";
import type { ApiOrderMode } from "@/types/orderMode";

import { getErrorMessage } from "@/utils/errors";
import { localize } from "@/utils/locale";
import { storeDateOf } from "@/utils/menus";

const StyledGrid = styled(Grid)({
  width: "100%",
  alignItems: "flex-end",
});

const toFormDate = (value?: string): string =>
  value ? (storeDateOf(value) ?? value) : "";

interface UpdateListingDialogProps {
  canEditPrice: boolean;
  canWrite: boolean;
  catalogItem?: StoreCatalogItem;
  item?: MenuItemType;
  mutate: () => void;
  openingHours?: string | null;
}

const UpdateListingDialog = ({
  canEditPrice,
  canWrite,
  catalogItem,
  item,
  mutate,
  openingHours,
}: UpdateListingDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const organizationSlug = useSearchParams().get("organization");

  const format = useFormatter();

  const locale = useLocale();
  const tCommon = useTranslations("common");
  const tMenus = useTranslations("menus");
  const tOrder = useTranslations("order");

  const isCreating = !item;
  const showOffer = isCreating || !!item.offer;
  const name = localize(catalogItem?.name ?? item?.name, locale);
  const suggestedPrice = catalogItem?.suggestedPrice;

  const listingFormSchema = useListingFormSchema(suggestedPrice);
  const {
    control,
    formState: { dirtyFields, errors },
    handleSubmit,
    register,
    setValue,
  } = useForm<ListingForm>({
    defaultValues: {
      availableModes: item?.availableModes ?? [...orderModeValues],
      kitchenStationId: item?.kitchenStationId ?? null,
      offer: {
        price: item?.offer?.price || "",
        availability: item?.offer?.availability || "InStock",
        availableHours: item?.offer?.availableHours || "",
        inventoryLevel: {
          value:
            item?.offer?.inventoryLevel?.value != null
              ? String(item.offer.inventoryLevel.value)
              : "",
          unitText: item?.offer?.inventoryLevel?.unitText || "",
        },
        dailyLimit:
          item?.offer?.dailyLimit != null ? String(item.offer.dailyLimit) : "",
        eligibleQuantity: {
          maxValue:
            item?.offer?.eligibleQuantity?.maxValue != null
              ? String(item.offer.eligibleQuantity.maxValue)
              : "",
        },
        deliveryLeadTimeMinutes:
          item?.offer?.deliveryLeadTimeMinutes != null
            ? String(item.offer.deliveryLeadTimeMinutes)
            : "",
        priceSpecification: {
          price: item?.offer?.priceSpecification?.price || "",
          validFrom: toFormDate(item?.offer?.priceSpecification?.validFrom),
          validThrough: toFormDate(
            item?.offer?.priceSpecification?.validThrough,
          ),
        },
      },
    },
    resolver: zodResolver(listingFormSchema),
  });

  const price = useWatch({ control, name: "offer.price" });
  const priceSpecificationPrice = useWatch({
    control,
    name: "offer.priceSpecification.price",
  });
  const availability = useWatch({ control, name: "offer.availability" });
  const listingLocked =
    !canWrite && (!item?.offer || item.offer.availability === "Discontinued");
  const availableHours = useWatch({ control, name: "offer.availableHours" });
  const availableModes = useWatch({ control, name: "availableModes" });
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
    availableModes,
    kitchenStationId,
    offer,
  }: ListingForm) => {
    const isListingDirty =
      !!dirtyFields.availableModes || !!dirtyFields.kitchenStationId;
    const isOfferDirty = !!item?.offer && !!dirtyFields.offer;

    if (!isCreating && (listingLocked || (!isListingDirty && !isOfferDirty))) {
      closeDialog();

      return;
    }

    const pricing = {
      price: offer.price || null,
      priceSpecification: offer.priceSpecification?.price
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
    };
    const isPricingDirty =
      canEditPrice &&
      (!!dirtyFields.offer?.price || !!dirtyFields.offer?.priceSpecification);
    const supply = {
      ...((isCreating || dirtyFields.offer?.availability) && {
        availability: offer.availability,
      }),
      ...((isCreating || dirtyFields.offer?.availableHours) && {
        availableHours: offer.availableHours || null,
      }),
      ...((isCreating || dirtyFields.offer?.deliveryLeadTimeMinutes) && {
        deliveryLeadTimeMinutes: offer.deliveryLeadTimeMinutes
          ? Number(offer.deliveryLeadTimeMinutes)
          : null,
      }),
      ...(dirtyFields.offer?.inventoryLevel && {
        inventoryLevel: {
          ...(dirtyFields.offer.inventoryLevel.value && {
            value: offer.inventoryLevel?.value
              ? Number(offer.inventoryLevel.value)
              : null,
          }),
          ...(dirtyFields.offer.inventoryLevel.unitText && {
            unitText: offer.inventoryLevel?.unitText || null,
          }),
        },
      }),
      ...((isCreating || dirtyFields.offer?.dailyLimit) && {
        dailyLimit: offer.dailyLimit ? Number(offer.dailyLimit) : null,
      }),
      ...((isCreating || dirtyFields.offer?.eligibleQuantity) && {
        eligibleQuantity: offer.eligibleQuantity?.maxValue
          ? { maxValue: Number(offer.eligibleQuantity.maxValue) }
          : null,
      }),
    };

    try {
      setDialog({ confirmLoading: true });

      if (isCreating && catalogItem && organizationSlug)
        await apiClient.POST(
          "/api/organizations/{organizationSlug}/menu-items",
          {
            params: { path: { organizationSlug } },
            body: {
              catalogItemId: catalogItem.id,
              availableModes,
              kitchenStationId,
              offer: { ...supply, ...(isPricingDirty && pricing) },
            },
          },
        );

      // 只有 itemAvailability 權限時打窄端點，整包 PATCH 會被後端的 menu:update 擋掉
      if (!canWrite && item?.offer)
        await apiClient.PATCH("/api/offers/{offerId}/availability", {
          params: { path: { offerId: item.offer.id } },
          body: {
            ...(dirtyFields.offer?.availability && {
              availability: offer.availability,
            }),
            ...(dirtyFields.offer?.inventoryLevel?.value && {
              inventoryLevel: {
                value: offer.inventoryLevel?.value
                  ? Number(offer.inventoryLevel.value)
                  : null,
              },
            }),
          },
        });

      if (canWrite && item && (isListingDirty || isPricingDirty))
        await apiClient.PATCH("/api/menu-items/{menuItemId}", {
          params: { path: { menuItemId: item.id } },
          body: {
            ...(dirtyFields.availableModes && { availableModes }),
            ...(dirtyFields.kitchenStationId && { kitchenStationId }),
            ...(isPricingDirty && {
              offer: {
                ...(dirtyFields.offer?.price && { price: pricing.price }),
                ...(dirtyFields.offer?.priceSpecification && {
                  priceSpecification: pricing.priceSpecification,
                }),
              },
            }),
          },
        });

      if (canWrite && item?.offer && Object.keys(supply).length > 0)
        await apiClient.PATCH("/api/offers/{offerId}", {
          params: { path: { offerId: item.offer.id } },
          body: supply,
        });

      enqueueSnackbar(
        tMenus(
          isCreating
            ? "listings.actions.createListing.success"
            : "items.actions.updateItem.success",
          { name },
        ),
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
    <FormBox id="update-listing-form" onSubmit={onSubmit}>
      <DialogContentText>{name}</DialogContentText>
      <KitchenStationField
        disabled={!canWrite}
        onChange={(value) =>
          setValue("kitchenStationId", value, { shouldDirty: true })
        }
        scope="item"
        value={kitchenStationId}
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
          setValue("availableModes", value as ApiOrderMode[], {
            shouldDirty: true,
          })
        }
        options={orderModeValues.map((value) => ({
          children: null,
          label: tOrder(`mode.${value}.label`),
          value,
        }))}
        required
        value={availableModes}
      />
      {showOffer && (
        <>
          <Divider flexItem>
            <Chip label={tMenus("items.offers.label")} size="small" />
          </Divider>
          <NumericFormat
            allowNegative={false}
            customInput={TextField}
            decimalScale={2}
            disabled={!canEditPrice}
            error={!!errors.offer?.price}
            fullWidth
            helperText={
              errors.offer?.price?.message ||
              (canEditPrice
                ? tMenus("listings.priceHelperText", {
                    hasSuggestedPrice: String(suggestedPrice != null),
                    price: format.number(Number(suggestedPrice ?? 0)),
                  })
                : canWrite
                  ? tMenus("listings.priceSetByBrand")
                  : undefined)
            }
            isAllowed={({ floatValue }) =>
              floatValue === undefined || floatValue <= 99999999.99
            }
            label={`${tMenus("items.offers.price.label")} ${tCommon("optional")}`}
            name="offer.price"
            onValueChange={({ value }) =>
              setValue("offer.price", value, { shouldDirty: true })
            }
            placeholder={tMenus("items.offers.price.placeholder")}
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
              (item?.offer?.autoSoldOut && availability === "SoldOut"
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
                (value) =>
                  canWrite || value !== "Discontinued" || listingLocked,
              )
              .map((value) => (
                <MenuItem key={value} value={value}>
                  {tMenus(`availability.options.${value}`)}
                </MenuItem>
              ))}
          </TextField>
          <StyledGrid container spacing={2}>
            <Grid size={{ xs: 12 }}>
              <NumericFormat
                allowNegative={false}
                customInput={TextField}
                decimalScale={2}
                disabled={!canEditPrice}
                error={!!errors.offer?.priceSpecification?.price}
                fullWidth
                helperText={errors.offer?.priceSpecification?.price?.message}
                isAllowed={({ floatValue }) =>
                  floatValue === undefined || floatValue <= 99999999.99
                }
                label={`${tMenus("items.offers.priceSpecification.price.label")} ${tCommon("optional")}`}
                name="offer.priceSpecification.price"
                onValueChange={({ value }) =>
                  setValue("offer.priceSpecification.price", value, {
                    shouldDirty: true,
                  })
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
                disabled={!canEditPrice || !priceSpecificationPrice}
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
                    { shouldDirty: true },
                  )
                }
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <DatePicker
                disabled={!canEditPrice || !priceSpecificationPrice}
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
                    { shouldDirty: true },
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
                  setValue(
                    "offer.dailyLimit",
                    value != null ? String(value) : "",
                    {
                      shouldDirty: true,
                    },
                  )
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
                  eligibleQuantityMaxValue
                    ? Number(eligibleQuantityMaxValue)
                    : null
                }
                onValueChange={(value) =>
                  setValue(
                    "offer.eligibleQuantity.maxValue",
                    value != null ? String(value) : "",
                    { shouldDirty: true },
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
                    { shouldDirty: true },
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
            onChange={(value) =>
              setValue("offer.availableHours", value, { shouldDirty: true })
            }
            openingHours={openingHours}
            value={availableHours}
          />
        </>
      )}
    </FormBox>
  );
};

export default UpdateListingDialog;
