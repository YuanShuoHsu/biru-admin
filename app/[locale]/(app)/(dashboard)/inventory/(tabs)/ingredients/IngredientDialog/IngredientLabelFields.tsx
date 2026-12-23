"use client";

import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";
import {
  useFormState,
  useWatch,
  type Control,
  type UseFormSetValue,
} from "react-hook-form";

import type { IngredientFormInput, IngredientFormOutput } from "./definitions";

import CheckboxesGroup from "@/components/CheckboxesGroup";

import { countries } from "@/constants/countries";

import {
  Autocomplete,
  Checkbox,
  FormControl,
  FormControlLabel,
  FormHelperText,
  TextField,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { allergenValues } from "@/types/api";

const VEGETARIAN_FLAGS = [
  "containsMeat",
  "containsEgg",
  "containsMilk",
  "containsFivePungent",
] as const;

const ORIGIN_FIELDS = ["porkOrigins", "beefOrigins"] as const;

const StyledFormControlLabel = styled(FormControlLabel)({
  alignSelf: "flex-start",
});

interface IngredientLabelFieldsProps {
  control: Control<IngredientFormInput, unknown, IngredientFormOutput>;
  disabled: boolean;
  setValue: UseFormSetValue<IngredientFormInput>;
}

const IngredientLabelFields = ({
  control,
  disabled,
  setValue,
}: IngredientLabelFieldsProps) => {
  const locale = useLocale();

  const tCommon = useTranslations("common");
  const tInventory = useTranslations("inventory");

  const { errors, isSubmitted } = useFormState({ control });

  const allergens = useWatch({ control, name: "allergens" });
  const geneticallyModified = useWatch({
    control,
    name: "geneticallyModified",
  });
  const labelsConfirmed = useWatch({ control, name: "labelsConfirmed" });
  const porkOrigins = useWatch({ control, name: "porkOrigins" });
  const beefOrigins = useWatch({ control, name: "beefOrigins" });
  const vegetarianValues = useWatch({ control, name: [...VEGETARIAN_FLAGS] });

  const origins = { beefOrigins, porkOrigins };
  const vegetarianFlags = VEGETARIAN_FLAGS.filter(
    (_, index) => vegetarianValues[index],
  );

  const regionNames = useMemo(
    () => new Intl.DisplayNames([locale], { type: "region" }),
    [locale],
  );

  const countryLabel = (code: string) =>
    `${regionNames.of(code) ?? code} (${code})`;

  const countryCodes = useMemo(
    () =>
      countries
        .map(({ code }) => code)
        // XK（科索沃）不是 ISO 3166-1 代碼，API 會拒收
        .filter((code) => code !== "XK")
        .sort((a, b) =>
          (regionNames.of(a) ?? a).localeCompare(
            regionNames.of(b) ?? b,
            locale,
          ),
        ),
    [locale, regionNames],
  );

  return (
    <>
      {ORIGIN_FIELDS.map((field) => (
        <Autocomplete
          disabled={disabled}
          filterSelectedOptions
          fullWidth
          getOptionLabel={countryLabel}
          key={field}
          multiple
          onChange={(_, value) => {
            setValue(field, value, {
              shouldDirty: true,
              shouldValidate: isSubmitted,
            });
            if (value.length)
              setValue("containsMeat", true, { shouldDirty: true });
          }}
          options={countryCodes}
          renderInput={(params) => (
            <TextField
              {...params}
              error={!!errors[field]}
              helperText={
                errors[field]?.message ||
                tInventory(`ingredients.${field}.helperText`)
              }
              label={`${tInventory(`ingredients.${field}.label`)} ${tCommon("optional")}`}
              placeholder={tInventory(`ingredients.${field}.placeholder`)}
            />
          )}
          value={origins[field]}
        />
      ))}
      <FormControl disabled={disabled}>
        <StyledFormControlLabel
          control={
            <Checkbox
              checked={geneticallyModified}
              onChange={(_, checked) =>
                setValue("geneticallyModified", checked, { shouldDirty: true })
              }
            />
          }
          label={tInventory("ingredients.geneticallyModified.label")}
        />
        <FormHelperText>
          {tInventory("ingredients.geneticallyModified.helperText")}
        </FormHelperText>
      </FormControl>
      <CheckboxesGroup
        disabled={disabled}
        error={!!errors.allergens}
        fullWidth
        helperText={
          errors.allergens?.message ||
          tInventory("ingredients.allergens.helperText")
        }
        label={`${tInventory("ingredients.allergens.label")} ${tCommon("optional")}`}
        onChange={(_event, value) =>
          setValue(
            "allergens",
            allergenValues.filter((allergen) => value.includes(allergen)),
            { shouldDirty: true },
          )
        }
        options={allergenValues.map((value) => ({
          children: null,
          label: tInventory(`ingredients.allergens.options.${value}`),
          value,
        }))}
        value={allergens}
      />
      <CheckboxesGroup
        disabled={disabled}
        fullWidth
        helperText={tInventory("ingredients.vegetarian.helperText")}
        label={`${tInventory("ingredients.vegetarian.label")} ${tCommon("optional")}`}
        onChange={(_event, value) => {
          for (const flag of VEGETARIAN_FLAGS)
            setValue(flag, value.includes(flag), { shouldDirty: true });
        }}
        options={VEGETARIAN_FLAGS.map((flag) => ({
          children: null,
          label: tInventory(`ingredients.vegetarian.options.${flag}`),
          value: flag,
        }))}
        value={vegetarianFlags}
      />
      <FormControl disabled={disabled}>
        <StyledFormControlLabel
          control={
            <Checkbox
              checked={labelsConfirmed}
              onChange={(_, checked) =>
                setValue("labelsConfirmed", checked, { shouldDirty: true })
              }
            />
          }
          label={tInventory("ingredients.labels.confirmed.label")}
        />
        <FormHelperText>
          {tInventory("ingredients.labels.confirmed.helperText")}
        </FormHelperText>
      </FormControl>
    </>
  );
};

export default IngredientLabelFields;
