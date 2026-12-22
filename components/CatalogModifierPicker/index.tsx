"use client";

import { useLocale } from "next-intl";

import type { CatalogModifierOption } from "@/hooks/useCatalogModifierOptions";

import { Autocomplete, TextField } from "@mui/material";

import type { CatalogModifier } from "@/types/catalog";

import { localize } from "@/utils/locale";

interface CatalogModifierPickerProps {
  error?: string;
  helperText: string;
  label: string;
  loading: boolean;
  onChange: (modifierIds: CatalogModifier["id"][]) => void;
  options: CatalogModifierOption[];
  placeholder: string;
  value: CatalogModifier["id"][];
}

const CatalogModifierPicker = ({
  error,
  helperText,
  label,
  loading,
  onChange,
  options,
  placeholder,
  value,
}: CatalogModifierPickerProps) => {
  const locale = useLocale();

  const optionIds = new Set(options.map(({ modifier: { id } }) => id));

  return (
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
      loading={loading}
      multiple
      onChange={(_event, selected) =>
        onChange([
          ...value.filter((id) => !optionIds.has(id)),
          ...selected.map(({ modifier: { id } }) => id),
        ])
      }
      options={options}
      renderInput={(params) => (
        <TextField
          {...params}
          error={!!error}
          helperText={error || helperText}
          label={label}
          placeholder={placeholder}
        />
      )}
      value={options.filter(({ modifier: { id } }) => value.includes(id))}
    />
  );
};

export default CatalogModifierPicker;
