"use client";

import { useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";
import { NumericFormat } from "react-number-format";
import useSWR from "swr";

import {
  type CatalogModifierForm,
  useCatalogModifierFormSchema,
} from "./definitions";

import CheckboxesGroup from "@/components/CheckboxesGroup";
import FormBox from "@/components/FormBox";
import LocalizedTextFields from "@/components/LocalizedTextFields";
import UploadAvatars from "@/components/UploadAvatars";

import { zodResolver } from "@hookform/resolvers/zod";

import { useUploadAvatarSrc } from "@/hooks/useUploadAvatarSrc";

import { apiClient } from "@/lib/api-client";

import {
  Autocomplete,
  FormControl,
  FormControlLabel,
  FormHelperText,
  MenuItem,
  Switch,
  TextField,
} from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import {
  cupSealValues,
  cupSizeValues,
  servingTemperatureValues,
  spiceLevelValues,
} from "@/types/api";
import type {
  CatalogModifier,
  CatalogModifierGroup,
  CatalogModifierGroupListResponse,
  CatalogModifierListResponse,
  CupSeal,
  CupSize,
} from "@/types/catalog";
import type { ServingTemperature, SpiceLevel } from "@/types/menus";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";
import { uploadImage } from "@/utils/images";
import { localize } from "@/utils/locale";

const IMAGE_UPLOAD_PATH = "/api/images/catalogModifier";
const MODIFIER_GROUPS_URL = "/api/catalog/modifier-groups";
const MAX_PRICE = 99999999.99;

interface ModifierOption {
  group: CatalogModifierGroup;
  modifier: CatalogModifier;
}

const getModifierOptions = async () => {
  const { data: groups } =
    await fetcher<CatalogModifierGroupListResponse>(MODIFIER_GROUPS_URL);
  const modifierLists = await Promise.all(
    groups.map(({ id }) =>
      fetcher<CatalogModifierListResponse>(
        `${MODIFIER_GROUPS_URL}/${id}/modifiers`,
      ),
    ),
  );

  return {
    groups,
    options: groups.flatMap((group, index) =>
      modifierLists[index].data.map((modifier) => ({ group, modifier })),
    ),
  };
};

interface CatalogModifierDialogProps {
  catalogModifierGroupId: string;
  modifier?: CatalogModifier;
  mutate: () => void;
}

const CatalogModifierDialog = ({
  catalogModifierGroupId,
  modifier,
  mutate,
}: CatalogModifierDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const locale = useLocale();
  const tCatalog = useTranslations("catalog");
  const tCommon = useTranslations("common");
  const tMenus = useTranslations("menus");
  const tOrder = useTranslations("order");

  const uploadKey = modifier
    ? `update-catalog-modifier-image-${modifier.id}`
    : "create-catalog-modifier-image";
  const imageSrc = useUploadAvatarSrc(uploadKey, modifier?.imageUrl);

  const {
    data: { groups, options } = { groups: [], options: [] },
    isLoading: optionsLoading,
  } = useSWR("catalog-modifier-rule-options", getModifierOptions);

  const ownerOrganizationId =
    groups.find(({ id }) => id === catalogModifierGroupId)
      ?.ownerOrganizationId ?? null;
  const ruleOptions = options.filter(
    ({ group, modifier: option }) =>
      (group.ownerOrganizationId === null ||
        group.ownerOrganizationId === ownerOrganizationId) &&
      (!modifier ||
        (option.id !== modifier.id &&
          !option.requiresModifierIds.includes(modifier.id) &&
          !option.excludesModifierIds.includes(modifier.id))),
  );

  const catalogModifierFormSchema = useCatalogModifierFormSchema();
  const {
    control,
    formState: { errors },
    handleSubmit,
    register,
    setValue,
  } = useForm<CatalogModifierForm>({
    defaultValues: {
      cupSeal: modifier?.cupSeal ?? null,
      cupSize: modifier?.cupSize ?? null,
      customerProvidedCup: modifier?.customerProvidedCup ?? false,
      displayName: modifier?.displayName ?? {},
      excludesModifierIds: modifier?.excludesModifierIds ?? [],
      priceAdjustment: modifier?.priceAdjustment ?? "",
      requiresModifierIds: modifier?.requiresModifierIds ?? [],
      servingTemperatures: modifier?.servingTemperatures ?? [],
      spiceLevel: modifier?.spiceLevel ?? null,
    },
    resolver: zodResolver(catalogModifierFormSchema),
  });

  const displayNameValue = useWatch({ control, name: "displayName" });
  const priceAdjustment = useWatch({ control, name: "priceAdjustment" });
  const customerProvidedCup = useWatch({
    control,
    name: "customerProvidedCup",
  });
  const cupSize = useWatch({ control, name: "cupSize" });
  const cupSeal = useWatch({ control, name: "cupSeal" });
  const spiceLevel = useWatch({ control, name: "spiceLevel" });
  const servingTemperatures = useWatch({
    control,
    name: "servingTemperatures",
  });
  const requiresModifierIds = useWatch({
    control,
    name: "requiresModifierIds",
  });
  const excludesModifierIds = useWatch({
    control,
    name: "excludesModifierIds",
  });

  const requiresOptions = ruleOptions.filter(
    ({ modifier: { id } }) => !excludesModifierIds.includes(id),
  );
  const excludesOptions = ruleOptions.filter(
    ({ modifier: { id } }) => !requiresModifierIds.includes(id),
  );

  const onSubmitHandler = async ({
    cupSeal,
    cupSize,
    customerProvidedCup,
    displayName,
    excludesModifierIds,
    priceAdjustment,
    requiresModifierIds,
    servingTemperatures,
    spiceLevel,
  }: CatalogModifierForm) => {
    try {
      setDialog({ confirmLoading: true });

      const body = {
        cupSeal,
        cupSize,
        customerProvidedCup,
        displayName,
        excludesModifierIds,
        priceAdjustment: priceAdjustment || null,
        requiresModifierIds,
        servingTemperatures: servingTemperatures.length
          ? servingTemperatures
          : null,
        spiceLevel,
      };

      if (modifier) {
        await apiClient.PATCH("/api/catalog/modifiers/{catalogModifierId}", {
          params: { path: { catalogModifierId: modifier.id } },
          body: {
            ...body,
            ...(imageSrc !== (modifier.imageUrl || null) && {
              image:
                imageSrc && (await uploadImage(IMAGE_UPLOAD_PATH, imageSrc)),
            }),
          },
        });
      } else {
        await apiClient.POST(
          "/api/catalog/modifier-groups/{catalogModifierGroupId}/modifiers",
          {
            params: { path: { catalogModifierGroupId } },
            body: {
              ...body,
              ...(imageSrc && {
                image: await uploadImage(IMAGE_UPLOAD_PATH, imageSrc),
              }),
            },
          },
        );
      }

      enqueueSnackbar(
        tCatalog(
          modifier
            ? "modifiers.actions.updateModifier.success"
            : "modifiers.actions.createModifier.success",
          { name: localize(displayName, locale) },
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

  const renderModifierRuleField = (
    name: "excludesModifierIds" | "requiresModifierIds",
    fieldOptions: ModifierOption[],
    value: string[],
  ) => (
    <Autocomplete
      fullWidth
      getOptionKey={({ modifier: { id } }) => id}
      getOptionLabel={({ modifier: { displayName } }) =>
        localize(displayName, locale)
      }
      groupBy={({ group: { displayName } }) => localize(displayName, locale)}
      isOptionEqualToValue={(option, selected) =>
        option.modifier.id === selected.modifier.id
      }
      loading={optionsLoading}
      multiple
      onChange={(_event, selected) =>
        setValue(
          name,
          selected.map(({ modifier: { id } }) => id),
        )
      }
      options={fieldOptions}
      renderInput={(params) => (
        <TextField
          {...params}
          error={!!errors[name]}
          helperText={
            errors[name]?.message || tCatalog(`modifiers.${name}.helperText`)
          }
          label={`${tCatalog(`modifiers.${name}.label`)} ${tCommon("optional")}`}
          placeholder={tCatalog(`modifiers.${name}.placeholder`)}
        />
      )}
      value={fieldOptions.filter(({ modifier: { id } }) => value.includes(id))}
    />
  );

  return (
    <FormBox id="catalog-modifier-form" onSubmit={onSubmit}>
      <UploadAvatars
        aspectRatio="16/9"
        fullWidth
        initialSrc={modifier?.imageUrl}
        shape="square"
        uploadKey={uploadKey}
      />
      <LocalizedTextFields
        fields={(lang) => [
          {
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
      <NumericFormat
        allowNegative={false}
        customInput={TextField}
        decimalScale={2}
        error={!!errors.priceAdjustment}
        fullWidth
        helperText={
          errors.priceAdjustment?.message ||
          tCatalog("modifiers.priceAdjustment.helperText")
        }
        isAllowed={({ floatValue }) =>
          floatValue === undefined || floatValue <= MAX_PRICE
        }
        label={`${tCatalog("modifiers.priceAdjustment.label")} ${tCommon("optional")}`}
        name="priceAdjustment"
        onBlur={register("priceAdjustment").onBlur}
        onValueChange={({ value }) => setValue("priceAdjustment", value)}
        placeholder={tCatalog("modifiers.priceAdjustment.placeholder")}
        thousandSeparator=","
        value={priceAdjustment}
        valueIsNumericString
      />
      <CheckboxesGroup
        error={!!errors.servingTemperatures}
        fullWidth
        helperText={
          errors.servingTemperatures?.message ||
          tCatalog("modifiers.servingTemperatures.helperText")
        }
        label={`${tMenus("items.servingTemperatures.label")} ${tCommon("optional")}`}
        onChange={(_event, value) =>
          setValue("servingTemperatures", value as ServingTemperature[])
        }
        options={servingTemperatureValues.map((value) => ({
          children: null,
          label: tMenus(`items.servingTemperatures.options.${value}`),
          value,
        }))}
        value={servingTemperatures}
      />
      <TextField
        error={!!errors.cupSize}
        fullWidth
        helperText={
          errors.cupSize?.message || tCatalog("modifiers.cupSize.helperText")
        }
        label={`${tCatalog("modifiers.cupSize.label")} ${tCommon("optional")}`}
        onChange={(event) =>
          setValue("cupSize", (event.target.value || null) as CupSize | null)
        }
        select
        slotProps={{
          inputLabel: { shrink: true },
          select: {
            displayEmpty: true,
            renderValue: () =>
              cupSize ? (
                tCatalog(`modifiers.cupSize.options.${cupSize}`)
              ) : (
                <em>{tCatalog("modifiers.cupSize.placeholder")}</em>
              ),
          },
        }}
        value={cupSize || ""}
      >
        <MenuItem value="">
          <em>{tCatalog("modifiers.cupSize.placeholder")}</em>
        </MenuItem>
        {cupSizeValues.map((value) => (
          <MenuItem key={value} value={value}>
            {tCatalog(`modifiers.cupSize.options.${value}`)}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        error={!!errors.cupSeal}
        fullWidth
        helperText={
          errors.cupSeal?.message || tCatalog("modifiers.cupSeal.helperText")
        }
        label={`${tCatalog("modifiers.cupSeal.label")} ${tCommon("optional")}`}
        onChange={(event) =>
          setValue("cupSeal", (event.target.value || null) as CupSeal | null)
        }
        select
        slotProps={{
          inputLabel: { shrink: true },
          select: {
            displayEmpty: true,
            renderValue: () =>
              cupSeal ? (
                tCatalog(`modifiers.cupSeal.options.${cupSeal}`)
              ) : (
                <em>{tCatalog("modifiers.cupSeal.placeholder")}</em>
              ),
          },
        }}
        value={cupSeal || ""}
      >
        <MenuItem value="">
          <em>{tCatalog("modifiers.cupSeal.placeholder")}</em>
        </MenuItem>
        {cupSealValues.map((value) => (
          <MenuItem key={value} value={value}>
            {tCatalog(`modifiers.cupSeal.options.${value}`)}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        error={!!errors.spiceLevel}
        fullWidth
        helperText={
          errors.spiceLevel?.message ||
          tCatalog("modifiers.spiceLevel.helperText")
        }
        label={`${tCatalog("modifiers.spiceLevel.label")} ${tCommon("optional")}`}
        onChange={(event) =>
          setValue(
            "spiceLevel",
            (event.target.value || null) as SpiceLevel | null,
          )
        }
        select
        slotProps={{
          inputLabel: { shrink: true },
          select: {
            displayEmpty: true,
            renderValue: () =>
              spiceLevel ? (
                tOrder(`menuItem.spiceLevels.${spiceLevel}`)
              ) : (
                <em>{tCatalog("modifiers.spiceLevel.placeholder")}</em>
              ),
          },
        }}
        value={spiceLevel || ""}
      >
        <MenuItem value="">
          <em>{tCatalog("modifiers.spiceLevel.placeholder")}</em>
        </MenuItem>
        {spiceLevelValues.map((value) => (
          <MenuItem key={value} value={value}>
            {tOrder(`menuItem.spiceLevels.${value}`)}
          </MenuItem>
        ))}
      </TextField>
      <FormControl fullWidth>
        <FormControlLabel
          control={
            <Switch
              checked={customerProvidedCup}
              onChange={(_event, checked) =>
                setValue("customerProvidedCup", checked)
              }
            />
          }
          label={tCatalog("modifiers.customerProvidedCup.label")}
        />
        <FormHelperText>
          {tCatalog("modifiers.customerProvidedCup.helperText")}
        </FormHelperText>
      </FormControl>
      {renderModifierRuleField(
        "requiresModifierIds",
        requiresOptions,
        requiresModifierIds,
      )}
      {renderModifierRuleField(
        "excludesModifierIds",
        excludesOptions,
        excludesModifierIds,
      )}
    </FormBox>
  );
};

export default CatalogModifierDialog;
