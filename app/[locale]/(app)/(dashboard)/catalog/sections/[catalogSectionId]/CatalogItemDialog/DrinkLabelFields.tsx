"use client";

import { useTranslations } from "next-intl";
import { useWatch, type Control, type UseFormSetValue } from "react-hook-form";
import { NumericFormat } from "react-number-format";

import type { CatalogItemForm } from "./definitions";

import OrderedPickerField from "@/components/OrderedPickerField";

import { DRINK_FACT_FIELDS, DRINK_ORIGIN_FIELDS } from "@/constants/catalog";

import { arrayMove } from "@dnd-kit/helpers";

import { useCountryOptions } from "@/hooks/useCountryOptions";

import {
  FormControl,
  FormHelperText,
  FormLabel,
  Grid,
  TextField,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import type { CupSize } from "@/types/catalog";

const MAX_DRINK_FACT = 9999;

const FactsFormControl = styled(FormControl)(({ theme }) => ({
  gap: theme.spacing(2),
})) as typeof FormControl;

interface DrinkLabelFieldsProps {
  control: Control<CatalogItemForm>;
  cupSizes: CupSize[];
  setValue: UseFormSetValue<CatalogItemForm>;
}

const DrinkLabelFields = ({
  control,
  cupSizes,
  setValue,
}: DrinkLabelFieldsProps) => {
  const tCatalog = useTranslations("catalog");
  const tCommon = useTranslations("common");

  const { countryCodes, countryLabel } = useCountryOptions();

  const drinkFacts = useWatch({ control, name: "drinkFacts" });
  const ingredientOrigins = useWatch({ control, name: "ingredientOrigins" });

  return (
    <>
      <FactsFormControl component="fieldset" fullWidth>
        <FormLabel component="legend">
          {`${tCatalog("items.drinkFacts.label")} ${tCommon("optional")}`}
        </FormLabel>
        <FormHelperText>
          {tCatalog("items.drinkFacts.helperText")}
        </FormHelperText>
        {cupSizes.map((cupSize) => (
          <Grid container key={cupSize} spacing={2}>
            {DRINK_FACT_FIELDS.map((field) => (
              <Grid key={field} size={{ xs: 12, sm: 4 }}>
                <NumericFormat
                  allowNegative={false}
                  customInput={TextField}
                  decimalScale={0}
                  fullWidth
                  isAllowed={({ floatValue }) =>
                    floatValue === undefined || floatValue <= MAX_DRINK_FACT
                  }
                  label={tCatalog(`items.drinkFacts.${field}`, {
                    cupSize: tCatalog(`modifiers.cupSize.options.${cupSize}`),
                  })}
                  name={`drinkFacts.${cupSize}.${field}`}
                  onValueChange={({ value }) =>
                    setValue(`drinkFacts.${cupSize}.${field}`, value, {
                      shouldDirty: true,
                    })
                  }
                  thousandSeparator=","
                  value={drinkFacts[cupSize][field]}
                  valueIsNumericString
                />
              </Grid>
            ))}
          </Grid>
        ))}
      </FactsFormControl>
      {DRINK_ORIGIN_FIELDS.map((ingredient) => {
        const origins = ingredientOrigins[ingredient];
        const setOrigins = (value: string[]) =>
          setValue(`ingredientOrigins.${ingredient}`, value, {
            shouldDirty: true,
          });

        return (
          <OrderedPickerField
            entries={origins.map((code) => ({
              key: code,
              primary: countryLabel(code),
            }))}
            getOptionLabel={countryLabel}
            helperText={tCatalog("items.ingredientOrigins.helperText")}
            key={ingredient}
            label={`${tCatalog(`items.ingredientOrigins.${ingredient}`)} ${tCommon("optional")}`}
            loading={false}
            onAdd={(code) => setOrigins([...origins, code])}
            onMove={(fromIndex, toIndex) =>
              setOrigins(arrayMove(origins, fromIndex, toIndex))
            }
            onRemove={(index) =>
              setOrigins(origins.filter((_code, i) => i !== index))
            }
            options={countryCodes.filter((code) => !origins.includes(code))}
            placeholder={tCatalog("items.ingredientOrigins.placeholder")}
          />
        );
      })}
    </>
  );
};

export default DrinkLabelFields;
