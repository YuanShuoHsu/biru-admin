"use client";

import { useLocale, useTranslations } from "next-intl";

import { useServerSearchOptions } from "@/hooks/useServerSearchOptions";

import { Autocomplete, CircularProgress, TextField } from "@mui/material";

import type { Recipe } from "@/types/inventory";

import { localize } from "@/utils/locale";

export type RecipeOption = Pick<Recipe, "id" | "name">;

interface RecipeFieldProps {
  label: string;
  onChange: (recipe: RecipeOption | null) => void;
  organizationSlug: string;
  value: RecipeOption | null;
}

const RecipeField = ({
  label,
  onChange,
  organizationSlug,
  value,
}: RecipeFieldProps) => {
  const locale = useLocale();
  const tInventory = useTranslations("inventory");

  const recipeSearch = useServerSearchOptions<RecipeOption>(
    `/api/organizations/${organizationSlug}/recipes?hasMenuItem=false`,
    value ? [value] : [],
  );

  return (
    <Autocomplete
      {...recipeSearch}
      fullWidth
      getOptionKey={({ id }) => id}
      getOptionLabel={({ name }) => localize(name, locale)}
      isOptionEqualToValue={(option, selected) => option.id === selected.id}
      onChange={(_event, recipe) => onChange(recipe)}
      renderInput={(params) => (
        <TextField
          {...params}
          label={label}
          placeholder={tInventory("takeawayPackaging.recipeId.placeholder")}
          slotProps={{
            ...params.slotProps,
            input: {
              ...params.slotProps.input,
              endAdornment: (
                <>
                  {recipeSearch.loading && (
                    <CircularProgress color="inherit" size={20} />
                  )}
                  {params.slotProps.input.endAdornment}
                </>
              ),
            },
          }}
        />
      )}
      value={value}
    />
  );
};

export default RecipeField;
