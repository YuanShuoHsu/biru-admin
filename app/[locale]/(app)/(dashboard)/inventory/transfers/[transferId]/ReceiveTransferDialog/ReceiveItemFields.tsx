"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import {
  type Control,
  type FieldErrors,
  type UseFormSetValue,
  useWatch,
} from "react-hook-form";
import { NumericFormat } from "react-number-format";

import type {
  ReceivableIngredient,
  ReceiveTransferFormInput,
} from "./definitions";

import { useServerSearchOptions } from "@/hooks/useServerSearchOptions";

import {
  Autocomplete,
  CircularProgress,
  FormHelperText,
  InputAdornment,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { transferShortageReasonValues } from "@/types/api";
import type { InventoryTransferItem } from "@/types/inventory";

import { localize } from "@/utils/locale";

const FieldsStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
}));

interface ReceiveItemFieldsProps {
  control: Control<ReceiveTransferFormInput>;
  errors?: FieldErrors<ReceiveTransferFormInput["items"][number]>;
  index: number;
  isSubmitted: boolean;
  item: InventoryTransferItem;
  organizationSlug: string;
  setValue: UseFormSetValue<ReceiveTransferFormInput>;
}

const ReceiveItemFields = ({
  control,
  errors,
  index,
  isSubmitted,
  item: { ingredientName, quantity, suggestedIngredient, unitCode },
  organizationSlug,
  setValue,
}: ReceiveItemFieldsProps) => {
  const format = useFormatter();
  const locale = useLocale();

  const tInventory = useTranslations("inventory");

  const { ingredient, receivedQuantity, shortageReason } = useWatch({
    control,
    name: `items.${index}`,
  });
  const received = Number(receivedQuantity);
  const short = receivedQuantity !== "" && received < Number(quantity);

  const ingredientSearch = useServerSearchOptions<ReceivableIngredient>(
    `/api/organizations/${organizationSlug}/ingredients`,
    ingredient ? [ingredient] : [],
  );

  const unit = tInventory(`units.${unitCode}`);

  return (
    <FieldsStack>
      <Typography variant="subtitle2">
        {tInventory("transfers.form.sentItem", {
          name: localize(ingredientName, locale),
          quantity: `${format.number(Number(quantity), { maximumFractionDigits: 3 })} ${unit}`,
        })}
      </Typography>
      <NumericFormat
        allowNegative={false}
        customInput={TextField}
        decimalScale={3}
        error={!!errors?.receivedQuantity}
        fullWidth
        helperText={errors?.receivedQuantity?.message}
        label={tInventory("transfers.receivedQuantity.label")}
        onValueChange={({ value }) => {
          setValue(`items.${index}.receivedQuantity`, value, {
            shouldValidate: isSubmitted,
          });
          if (Number(value) >= Number(quantity))
            setValue(`items.${index}.shortageReason`, "");
        }}
        required
        slotProps={{
          input: {
            endAdornment: (
              <InputAdornment position="end">{unit}</InputAdornment>
            ),
          },
        }}
        thousandSeparator=","
        value={receivedQuantity}
        valueIsNumericString
      />
      {short && (
        <TextField
          error={!!errors?.shortageReason}
          fullWidth
          helperText={
            errors?.shortageReason?.message ??
            (shortageReason &&
              tInventory(
                `transfers.form.shortageReason.helperText.${shortageReason}`,
              ))
          }
          label={tInventory("transfers.shortageReason.label")}
          onChange={(event) =>
            setValue(
              `items.${index}.shortageReason`,
              event.target
                .value as ReceiveTransferFormInput["items"][number]["shortageReason"],
              { shouldValidate: isSubmitted },
            )
          }
          required
          select
          value={shortageReason}
        >
          {transferShortageReasonValues.map((value) => (
            <MenuItem key={value} value={value}>
              {tInventory(`transfers.shortageReason.options.${value}`)}
            </MenuItem>
          ))}
        </TextField>
      )}
      {(received > 0 || receivedQuantity === "") && (
        <Autocomplete
          {...ingredientSearch}
          fullWidth
          getOptionDisabled={(option) =>
            !!option.unitCode && option.unitCode !== unitCode
          }
          getOptionLabel={({ name }) => localize(name, locale)}
          isOptionEqualToValue={(option, value) => option.id === value.id}
          onChange={(_, value) =>
            setValue(`items.${index}.ingredient`, value, {
              shouldValidate: isSubmitted,
            })
          }
          renderInput={(params) => (
            <TextField
              {...params}
              error={!!errors?.ingredient}
              helperText={errors?.ingredient?.message}
              label={tInventory("transfers.form.receivedIngredient.label")}
              required
              slotProps={{
                ...params.slotProps,
                input: {
                  ...params.slotProps.input,
                  endAdornment: (
                    <>
                      {ingredientSearch.loading && (
                        <CircularProgress color="inherit" size={20} />
                      )}
                      {params.slotProps.input.endAdornment}
                    </>
                  ),
                },
              }}
            />
          )}
          value={ingredient}
        />
      )}
      {!suggestedIngredient && !ingredient && (
        <FormHelperText>
          {tInventory("transfers.form.receivedIngredient.missing", { unit })}
        </FormHelperText>
      )}
    </FieldsStack>
  );
};

export default ReceiveItemFields;
