"use client";

import dayjs from "dayjs";
import { useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";
import { NumericFormat } from "react-number-format";

import ItemCombosAlert from "../ItemCombosAlert";
import { type CatalogItemForm, useCatalogItemFormSchema } from "./definitions";
import DrinkLabelFields from "./DrinkLabelFields";

import CatalogModifierPicker from "@/components/CatalogModifierPicker";
import CatalogTargetPicker from "@/components/CatalogTargetPicker";
import CheckboxesGroup from "@/components/CheckboxesGroup";
import FormBox from "@/components/FormBox";
import LocalizedTextFields from "@/components/LocalizedTextFields";
import OrderedPickerField from "@/components/OrderedPickerField";
import UploadAvatars from "@/components/UploadAvatars";

import { DEFAULT_CUP_SIZE } from "@/constants/catalog";
import { SERVING_TEMPERATURE_OF_LEVEL } from "@/constants/menus";

import { arrayMove } from "@dnd-kit/helpers";
import { zodResolver } from "@hookform/resolvers/zod";

import { useCatalogItemOptions } from "@/hooks/useCatalogItemOptions";
import { useCatalogModifierOptions } from "@/hooks/useCatalogModifierOptions";
import { useUploadAvatarSrc } from "@/hooks/useUploadAvatarSrc";

import { apiClient } from "@/lib/api-client";

import {
  FormControl,
  FormControlLabel,
  FormHelperText,
  Grid,
  MenuItem,
  Skeleton,
  Switch,
  TextField,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";

import { useDialogStore } from "@/providers/dialog-store-provider";

import {
  cupSizeValues,
  servingTemperatureLevelValues,
  servingTemperatureValues,
  spiceLevelValues,
  sweetnessLevelValues,
  sweetnessValues,
} from "@/types/api";
import type { CatalogItem } from "@/types/catalog";
import type {
  ServingTemperature,
  ServingTemperatureLevel,
  SpiceLevel,
  SweetnessLevel,
} from "@/types/menus";

import {
  isUsableBy,
  toDrinkFacts,
  toDrinkFactsForm,
  toIngredientOrigins,
} from "@/utils/catalog";
import { getErrorMessage } from "@/utils/errors";
import { uploadImage } from "@/utils/images";
import { localize, toLocalizedFormValue } from "@/utils/locale";

const IMAGE_UPLOAD_PATH = "/api/images/catalogItem";
const MAX_PRICE = 99999999.99;

const StyledGrid = styled(Grid)({
  width: "100%",
  alignItems: "flex-end",
});

interface CatalogItemDialogProps {
  catalogSectionId: string;
  item?: CatalogItem;
  mutate: () => void;
}

const CatalogItemDialog = ({
  catalogSectionId,
  item,
  mutate,
}: CatalogItemDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const locale = useLocale();
  const tCatalog = useTranslations("catalog");
  const tCommon = useTranslations("common");
  const tMenus = useTranslations("menus");
  const tOrder = useTranslations("order");

  const uploadKey = item
    ? `update-catalog-item-image-${item.id}`
    : "create-catalog-item-image";
  const imageSrc = useUploadAvatarSrc(uploadKey, item?.imageUrl);

  const ownerOrganizationId = item?.ownerOrganizationId ?? null;

  const {
    groups: modifierGroups,
    isLoading: modifierOptionsLoading,
    options: modifierOptions,
  } = useCatalogModifierOptions();
  const { isLoading: sectionsLoading, sections: catalogSections } =
    useCatalogItemOptions();

  const sections = catalogSections.filter(isUsableBy(ownerOrganizationId));

  const catalogItemFormSchema = useCatalogItemFormSchema();
  const {
    control,
    formState: { dirtyFields, errors },
    handleSubmit,
    register,
    setValue,
  } = useForm<CatalogItemForm>({
    defaultValues: {
      addOns:
        item?.addOns.map(({ price, ...target }) => ({
          ...target,
          price: price ?? "",
        })) ?? [],
      catalogSectionId,
      description: toLocalizedFormValue(item?.description),
      discontinued: item?.discontinued ?? false,
      drinkFacts: toDrinkFactsForm(item?.drinkFacts),
      excludedModifierIds: item?.excludedModifierIds ?? [],
      fixedSpiceLevel: item?.fixedSpiceLevel ?? null,
      fixedSweetnessLevel: item?.fixedSweetnessLevel ?? null,
      ingredientOrigins: {
        coffee: item?.ingredientOrigins?.coffee ?? [],
        tea: item?.ingredientOrigins?.tea ?? [],
      },
      modifierGroupIds: item?.modifierGroupIds ?? [],
      name: item?.name ?? {},
      priceSpecification: {
        price: item?.priceSpecification?.price ?? "",
        validFrom: item?.priceSpecification?.validFrom ?? "",
        validThrough: item?.priceSpecification?.validThrough ?? "",
      },
      recommendedServingTemperatureLevel:
        item?.recommendedServingTemperatureLevel ?? null,
      recommendedSpiceLevel: item?.recommendedSpiceLevel ?? null,
      recommendedSweetnessLevel: item?.recommendedSweetnessLevel ?? null,
      servingTemperatures: item?.servingTemperatures ?? [],
      suggestedPrice: item?.suggestedPrice ?? "",
      sweetness: item?.sweetness ?? "NotApplicable",
    },
    resolver: zodResolver(catalogItemFormSchema),
  });

  const selectedSectionId = useWatch({ control, name: "catalogSectionId" });
  const nameValue = useWatch({ control, name: "name" });
  const descriptionValue = useWatch({ control, name: "description" });
  const servingTemperatures = useWatch({
    control,
    name: "servingTemperatures",
  });
  const recommendedServingTemperatureLevel = useWatch({
    control,
    name: "recommendedServingTemperatureLevel",
  });
  const sweetness = useWatch({ control, name: "sweetness" });
  const fixedSweetnessLevel = useWatch({
    control,
    name: "fixedSweetnessLevel",
  });
  const recommendedSweetnessLevel = useWatch({
    control,
    name: "recommendedSweetnessLevel",
  });
  const recommendedSpiceLevel = useWatch({
    control,
    name: "recommendedSpiceLevel",
  });
  const fixedSpiceLevel = useWatch({ control, name: "fixedSpiceLevel" });
  const suggestedPrice = useWatch({ control, name: "suggestedPrice" });
  const priceSpecificationPrice = useWatch({
    control,
    name: "priceSpecification.price",
  });
  const priceSpecificationValidFrom = useWatch({
    control,
    name: "priceSpecification.validFrom",
  });
  const priceSpecificationValidThrough = useWatch({
    control,
    name: "priceSpecification.validThrough",
  });
  const discontinued = useWatch({ control, name: "discontinued" });
  const modifierGroupIds = useWatch({ control, name: "modifierGroupIds" });
  const excludedModifierIds = useWatch({
    control,
    name: "excludedModifierIds",
  });
  const addOns = useWatch({ control, name: "addOns" });

  const savedDrinkFacts = item?.drinkFacts ?? [];
  const cupSizes = cupSizeValues.filter(
    (size) =>
      size === DEFAULT_CUP_SIZE ||
      savedDrinkFacts.some(({ cupSize }) => cupSize === size) ||
      modifierOptions.some(
        ({ group, modifier }) =>
          modifier.cupSize === size &&
          modifierGroupIds.includes(group.id) &&
          !excludedModifierIds.includes(modifier.id),
      ),
  );
  const hasDrinkLabels =
    servingTemperatures.length > 0 ||
    savedDrinkFacts.length > 0 ||
    !!item?.ingredientOrigins;

  const setAddOns = (value: CatalogItemForm["addOns"]) =>
    setValue("addOns", value, { shouldDirty: true });

  const selectedSection = sections.find(({ id }) => id === selectedSectionId);

  const onSubmitHandler = async ({
    addOns,
    catalogSectionId: nextSectionId,
    description,
    discontinued,
    drinkFacts,
    excludedModifierIds,
    fixedSpiceLevel,
    fixedSweetnessLevel,
    ingredientOrigins,
    modifierGroupIds,
    name,
    priceSpecification,
    recommendedServingTemperatureLevel,
    recommendedSpiceLevel,
    recommendedSweetnessLevel,
    servingTemperatures,
    suggestedPrice,
    sweetness,
  }: CatalogItemForm) => {
    try {
      setDialog({ confirmLoading: true });

      const body = {
        addOns: addOns.map(({ catalogItemId, catalogSectionId, price }) => ({
          ...(catalogItemId
            ? { catalogItemId }
            : { catalogSectionId: catalogSectionId ?? undefined }),
          price: price || null,
        })),
        description,
        discontinued,
        drinkFacts: toDrinkFacts(drinkFacts),
        excludedModifierIds,
        fixedSpiceLevel,
        fixedSweetnessLevel: sweetness === "Fixed" ? fixedSweetnessLevel : null,
        ingredientOrigins: toIngredientOrigins(ingredientOrigins),
        modifierGroupIds,
        name,
        priceSpecification: priceSpecification.price
          ? {
              price: priceSpecification.price,
              ...(priceSpecification.validFrom && {
                validFrom: priceSpecification.validFrom,
              }),
              ...(priceSpecification.validThrough && {
                validThrough: priceSpecification.validThrough,
              }),
            }
          : null,
        recommendedServingTemperatureLevel,
        recommendedSpiceLevel,
        recommendedSweetnessLevel:
          sweetness === "Adjustable" ? recommendedSweetnessLevel : null,
        servingTemperatures,
        suggestedPrice: suggestedPrice || null,
        sweetness,
      };

      if (item) {
        const changes = {
          ...(dirtyFields.addOns && { addOns: body.addOns }),
          ...(dirtyFields.description && { description: body.description }),
          ...(dirtyFields.discontinued && { discontinued: body.discontinued }),
          ...(dirtyFields.drinkFacts && { drinkFacts: body.drinkFacts }),
          ...(dirtyFields.excludedModifierIds && {
            excludedModifierIds: body.excludedModifierIds,
          }),
          ...(dirtyFields.fixedSpiceLevel && {
            fixedSpiceLevel: body.fixedSpiceLevel,
          }),
          ...(dirtyFields.ingredientOrigins && {
            ingredientOrigins: body.ingredientOrigins,
          }),
          ...(dirtyFields.modifierGroupIds && {
            modifierGroupIds: body.modifierGroupIds,
          }),
          ...(dirtyFields.name && { name: body.name }),
          ...(dirtyFields.priceSpecification && {
            priceSpecification: body.priceSpecification,
          }),
          ...(dirtyFields.recommendedServingTemperatureLevel && {
            recommendedServingTemperatureLevel:
              body.recommendedServingTemperatureLevel,
            servingTemperatures: body.servingTemperatures,
          }),
          ...(dirtyFields.recommendedSpiceLevel && {
            recommendedSpiceLevel: body.recommendedSpiceLevel,
          }),
          ...(dirtyFields.servingTemperatures && {
            servingTemperatures: body.servingTemperatures,
          }),
          ...(dirtyFields.suggestedPrice && {
            suggestedPrice: body.suggestedPrice,
          }),
          ...((dirtyFields.fixedSweetnessLevel ||
            dirtyFields.recommendedSweetnessLevel ||
            dirtyFields.sweetness) && {
            fixedSweetnessLevel: body.fixedSweetnessLevel,
            recommendedSweetnessLevel: body.recommendedSweetnessLevel,
            sweetness: body.sweetness,
          }),
          ...(nextSectionId !== catalogSectionId && {
            catalogSectionId: nextSectionId,
          }),
          ...(imageSrc !== (item.imageUrl || null) && {
            image: imageSrc && (await uploadImage(IMAGE_UPLOAD_PATH, imageSrc)),
          }),
        };

        if (!Object.keys(changes).length) {
          closeDialog();

          return;
        }

        await apiClient.PATCH("/api/catalog/items/{catalogItemId}", {
          params: { path: { catalogItemId: item.id } },
          body: changes,
        });
      } else {
        await apiClient.POST("/api/catalog/sections/{catalogSectionId}/items", {
          params: { path: { catalogSectionId } },
          body: {
            ...body,
            ...(imageSrc && {
              image: await uploadImage(IMAGE_UPLOAD_PATH, imageSrc),
            }),
          },
        });
      }

      enqueueSnackbar(
        tCatalog(
          item
            ? "items.actions.updateItem.success"
            : "items.actions.createItem.success",
          { name: localize(name, locale) },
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
    <FormBox id="catalog-item-form" onSubmit={onSubmit}>
      <UploadAvatars
        aspectRatio="16/9"
        fullWidth
        initialSrc={item?.imageUrl}
        shape="square"
        uploadKey={uploadKey}
      />
      {item && (
        <TextField
          error={!!errors.catalogSectionId}
          fullWidth
          helperText={
            errors.catalogSectionId?.message ||
            tCatalog("items.catalogSectionId.helperText")
          }
          label={tCatalog("items.catalogSectionId.label")}
          onChange={(event) =>
            setValue("catalogSectionId", event.target.value, {
              shouldDirty: true,
            })
          }
          required
          select
          slotProps={{
            inputLabel: { shrink: true },
            select: {
              displayEmpty: true,
              renderValue: () =>
                selectedSection ? (
                  localize(selectedSection.name, locale)
                ) : sectionsLoading ? (
                  <Skeleton />
                ) : (
                  selectedSectionId
                ),
            },
          }}
          value={selectedSection ? selectedSectionId : ""}
        >
          {sections.map(({ id, name }) => (
            <MenuItem key={id} value={id}>
              {localize(name, locale)}
            </MenuItem>
          ))}
        </TextField>
      )}
      <LocalizedTextFields
        fields={(lang) => [
          {
            error: !!errors.name?.[lang],
            fullWidth: true,
            helperText: errors.name?.[lang]?.message,
            label: tMenus("items.name.label"),
            onChange: (event) =>
              setValue(
                "name",
                { ...nameValue, [lang]: event.target.value },
                { shouldDirty: true },
              ),
            placeholder: tMenus("items.name.placeholder"),
            required: true,
            value: nameValue?.[lang] || "",
          },
          {
            error: !!errors.description?.[lang],
            fullWidth: true,
            helperText: errors.description?.[lang]?.message,
            label: `${tMenus("items.description.label")} ${tCommon("optional")}`,
            maxRows: 4,
            multiline: true,
            onChange: (event) =>
              setValue(
                "description",
                {
                  ...descriptionValue,
                  [lang]: event.target.value,
                },
                { shouldDirty: true },
              ),
            placeholder: tMenus("items.description.placeholder"),
            slotProps: { htmlInput: { maxLength: 160 } },
            value: descriptionValue?.[lang] || "",
          },
        ]}
      />
      <CheckboxesGroup
        error={!!errors.servingTemperatures}
        fullWidth
        helperText={
          errors.servingTemperatures?.message ||
          tMenus("items.servingTemperatures.helperText")
        }
        label={`${tMenus("items.servingTemperatures.label")} ${tCommon("optional")}`}
        onChange={(_event, value) => {
          const next = value as ServingTemperature[];

          setValue("servingTemperatures", next, { shouldDirty: true });

          if (
            recommendedServingTemperatureLevel &&
            !next.includes(
              SERVING_TEMPERATURE_OF_LEVEL[recommendedServingTemperatureLevel],
            )
          )
            setValue("recommendedServingTemperatureLevel", null, {
              shouldDirty: true,
            });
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
              { shouldDirty: true },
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
              { shouldDirty: true },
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
      <TextField
        error={!!errors.recommendedSpiceLevel}
        fullWidth
        helperText={
          errors.recommendedSpiceLevel?.message ||
          tCatalog("items.recommendedSpiceLevel.helperText")
        }
        label={`${tCatalog("items.recommendedSpiceLevel.label")} ${tCommon("optional")}`}
        onChange={(event) =>
          setValue(
            "recommendedSpiceLevel",
            (event.target.value || null) as SpiceLevel | null,
            { shouldDirty: true },
          )
        }
        select
        slotProps={{
          inputLabel: { shrink: true },
          select: {
            displayEmpty: true,
            renderValue: () =>
              recommendedSpiceLevel ? (
                tOrder(`menuItem.spiceLevels.${recommendedSpiceLevel}`)
              ) : (
                <em>{tCatalog("items.recommendedSpiceLevel.placeholder")}</em>
              ),
          },
        }}
        value={recommendedSpiceLevel || ""}
      >
        <MenuItem value="">
          <em>{tCatalog("items.recommendedSpiceLevel.placeholder")}</em>
        </MenuItem>
        {spiceLevelValues.map((value) => (
          <MenuItem key={value} value={value}>
            {tOrder(`menuItem.spiceLevels.${value}`)}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        error={!!errors.fixedSpiceLevel}
        fullWidth
        helperText={
          errors.fixedSpiceLevel?.message ||
          tCatalog("items.fixedSpiceLevel.helperText")
        }
        label={`${tCatalog("items.fixedSpiceLevel.label")} ${tCommon("optional")}`}
        onChange={(event) =>
          setValue(
            "fixedSpiceLevel",
            (event.target.value || null) as SpiceLevel | null,
            { shouldDirty: true },
          )
        }
        select
        slotProps={{
          inputLabel: { shrink: true },
          select: {
            displayEmpty: true,
            renderValue: () =>
              fixedSpiceLevel ? (
                tOrder(`menuItem.spiceLevels.${fixedSpiceLevel}`)
              ) : (
                <em>{tCatalog("items.fixedSpiceLevel.placeholder")}</em>
              ),
          },
        }}
        value={fixedSpiceLevel || ""}
      >
        <MenuItem value="">
          <em>{tCatalog("items.fixedSpiceLevel.placeholder")}</em>
        </MenuItem>
        {spiceLevelValues.map((value) => (
          <MenuItem key={value} value={value}>
            {tOrder(`menuItem.spiceLevels.${value}`)}
          </MenuItem>
        ))}
      </TextField>
      <NumericFormat
        allowNegative={false}
        customInput={TextField}
        decimalScale={2}
        error={!!errors.suggestedPrice}
        fullWidth
        helperText={
          errors.suggestedPrice?.message ||
          tCatalog("items.suggestedPrice.helperText")
        }
        isAllowed={({ floatValue }) =>
          floatValue === undefined || floatValue <= MAX_PRICE
        }
        label={`${tCatalog("items.suggestedPrice.label")} ${tCommon("optional")}`}
        name="suggestedPrice"
        onValueChange={({ value }) =>
          setValue("suggestedPrice", value, { shouldDirty: true })
        }
        placeholder={tCatalog("items.suggestedPrice.placeholder")}
        thousandSeparator=","
        value={suggestedPrice}
        valueIsNumericString
      />
      <StyledGrid container spacing={2}>
        <Grid size={{ xs: 12 }}>
          <NumericFormat
            allowNegative={false}
            customInput={TextField}
            decimalScale={2}
            error={!!errors.priceSpecification?.price}
            fullWidth
            helperText={
              errors.priceSpecification?.price?.message ||
              tCatalog("items.priceSpecification.price.helperText")
            }
            isAllowed={({ floatValue }) =>
              floatValue === undefined || floatValue <= MAX_PRICE
            }
            label={`${tCatalog("items.priceSpecification.price.label")} ${tCommon("optional")}`}
            name="priceSpecification.price"
            onValueChange={({ value }) =>
              setValue("priceSpecification.price", value, { shouldDirty: true })
            }
            placeholder={tCatalog("items.priceSpecification.price.placeholder")}
            thousandSeparator=","
            value={priceSpecificationPrice}
            valueIsNumericString
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <DatePicker
            disabled={!priceSpecificationPrice}
            label={`${tCatalog("items.priceSpecification.validFrom.label")} ${tCommon("optional")}`}
            maxDate={
              priceSpecificationValidThrough
                ? dayjs(priceSpecificationValidThrough)
                : undefined
            }
            onChange={(date) =>
              setValue(
                "priceSpecification.validFrom",
                date ? date.format("YYYY-MM-DD") : "",
                { shouldDirty: true },
              )
            }
            slotProps={{
              field: { clearable: true },
              textField: {
                error: !!errors.priceSpecification?.validFrom,
                fullWidth: true,
                helperText: errors.priceSpecification?.validFrom?.message,
              },
            }}
            value={
              priceSpecificationValidFrom
                ? dayjs(priceSpecificationValidFrom)
                : null
            }
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <DatePicker
            disabled={!priceSpecificationPrice}
            label={`${tCatalog("items.priceSpecification.validThrough.label")} ${tCommon("optional")}`}
            minDate={
              priceSpecificationValidFrom
                ? dayjs(priceSpecificationValidFrom)
                : undefined
            }
            onChange={(date) =>
              setValue(
                "priceSpecification.validThrough",
                date ? date.format("YYYY-MM-DD") : "",
                { shouldDirty: true },
              )
            }
            slotProps={{
              field: { clearable: true },
              textField: {
                error: !!errors.priceSpecification?.validThrough,
                fullWidth: true,
                helperText: errors.priceSpecification?.validThrough?.message,
              },
            }}
            value={
              priceSpecificationValidThrough
                ? dayjs(priceSpecificationValidThrough)
                : null
            }
          />
        </Grid>
      </StyledGrid>
      <OrderedPickerField
        entries={modifierGroupIds.map((id) => {
          const group = modifierGroups.find((option) => option.id === id);

          return {
            key: id,
            primary: group ? (
              localize(group.displayName, locale)
            ) : modifierOptionsLoading ? (
              <Skeleton />
            ) : (
              id
            ),
          };
        })}
        error={errors.modifierGroupIds?.message}
        getOptionKey={({ id }) => id}
        getOptionLabel={({ displayName }) => localize(displayName, locale)}
        helperText={tCatalog("items.modifierGroupIds.helperText")}
        label={`${tCatalog("items.modifierGroupIds.label")} ${tCommon("optional")}`}
        loading={modifierOptionsLoading}
        onAdd={({ id }) =>
          setValue("modifierGroupIds", [...modifierGroupIds, id], {
            shouldDirty: true,
          })
        }
        onMove={(fromIndex, toIndex) =>
          setValue(
            "modifierGroupIds",
            arrayMove(modifierGroupIds, fromIndex, toIndex),
            { shouldDirty: true },
          )
        }
        onRemove={(index) =>
          setValue(
            "modifierGroupIds",
            modifierGroupIds.filter((_id, i) => i !== index),
            { shouldDirty: true },
          )
        }
        options={modifierGroups.filter(
          (group) =>
            isUsableBy(ownerOrganizationId)(group) &&
            !modifierGroupIds.includes(group.id),
        )}
        placeholder={tCatalog("items.modifierGroupIds.placeholder")}
      />
      <CatalogModifierPicker
        error={errors.excludedModifierIds?.message}
        helperText={tCatalog("items.excludedModifierIds.helperText")}
        label={`${tCatalog("items.excludedModifierIds.label")} ${tCommon("optional")}`}
        loading={modifierOptionsLoading}
        onChange={(modifierIds) =>
          setValue("excludedModifierIds", modifierIds, { shouldDirty: true })
        }
        options={modifierOptions.filter(
          ({ group, modifier }) =>
            modifierGroupIds.includes(group.id) ||
            excludedModifierIds.includes(modifier.id),
        )}
        placeholder={tCatalog("items.excludedModifierIds.placeholder")}
        value={excludedModifierIds}
      />
      {hasDrinkLabels && (
        <DrinkLabelFields
          control={control}
          cupSizes={cupSizes}
          setValue={setValue}
        />
      )}
      <CatalogTargetPicker
        error={errors.addOns?.message}
        excludedItemId={item?.id}
        helperText={tCatalog("items.addOns.helperText")}
        label={`${tCatalog("items.addOns.label")} ${tCommon("optional")}`}
        onAdd={(target) => setAddOns([...addOns, { ...target, price: "" }])}
        onChange={setAddOns}
        ownerOrganizationId={ownerOrganizationId}
        placeholder={tCatalog("items.addOns.placeholder")}
        renderContent={({ price }, index) => (
          <NumericFormat
            allowNegative={false}
            customInput={TextField}
            decimalScale={2}
            fullWidth
            helperText={tCatalog("items.addOns.price.helperText")}
            isAllowed={({ floatValue }) =>
              floatValue === undefined || floatValue <= MAX_PRICE
            }
            label={`${tCatalog("items.addOns.price.label")} ${tCommon("optional")}`}
            margin="dense"
            name={`addOns.${index}.price`}
            onValueChange={({ value }) =>
              setAddOns(
                addOns.map((addOn, i) =>
                  i === index ? { ...addOn, price: value } : addOn,
                ),
              )
            }
            placeholder={tCatalog("items.addOns.price.placeholder")}
            size="small"
            thousandSeparator=","
            value={price}
            valueIsNumericString
          />
        )}
        value={addOns}
      />
      <FormControl fullWidth>
        {item && discontinued && !item.discontinued && (
          <ItemCombosAlert itemId={item.id} messageKey="discontinued.combos" />
        )}
        <FormControlLabel
          control={
            <Switch
              checked={discontinued}
              onChange={(_event, checked) =>
                setValue("discontinued", checked, { shouldDirty: true })
              }
            />
          }
          label={tCatalog("items.discontinued.label")}
        />
        <FormHelperText>
          {tCatalog("items.discontinued.helperText")}
        </FormHelperText>
      </FormControl>
    </FormBox>
  );
};

export default CatalogItemDialog;
