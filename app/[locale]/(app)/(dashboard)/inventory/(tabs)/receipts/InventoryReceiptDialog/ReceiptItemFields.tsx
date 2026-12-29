"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";
import {
  type Control,
  type FieldErrors,
  type UseFormRegister,
  type UseFormSetValue,
  useWatch,
} from "react-hook-form";
import { NumericFormat } from "react-number-format";

import {
  type InventoryReceiptFormInput,
  type InventoryReceiptItemFormInput,
  PACKAGES_MAX,
  PRICE_MAX,
  QUANTITY_MAX,
  type ReceiptIngredientOption,
} from "./definitions";

import { PLATFORM_TIMEZONE } from "@/constants/timezone";

import { useFormatMoney } from "@/hooks/useFormatMoney";
import { useServerSearchOptions } from "@/hooks/useServerSearchOptions";

import { DeleteOutlined } from "@mui/icons-material";
import {
  Autocomplete,
  CircularProgress,
  IconButton,
  MenuItem,
  Stack,
  TextField,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";

import { localize } from "@/utils/locale";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

const ItemStack = styled(Stack)(({ theme }) => ({
  alignItems: "flex-start",
  gap: theme.spacing(1),
}));

const FieldsStack = styled(Stack)(({ theme }) => ({
  flex: 1,
  gap: theme.spacing(1),
  minWidth: 0,
}));

const AmountStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
}));

const StyledIconButton = styled(IconButton)(({ theme }) => ({
  marginTop: theme.spacing(1),
}));

interface ReceiptItemFieldsProps {
  control: Control<InventoryReceiptFormInput>;
  errors?: FieldErrors<InventoryReceiptItemFormInput>;
  index: number;
  isSubmitted: boolean;
  onRemove: () => void;
  organizationSlug: string;
  register: UseFormRegister<InventoryReceiptFormInput>;
  setValue: UseFormSetValue<InventoryReceiptFormInput>;
  showPrice: boolean;
  usedIngredientIds: Set<string>;
}

const ReceiptItemFields = ({
  control,
  errors,
  index,
  isSubmitted,
  onRemove,
  organizationSlug,
  register,
  setValue,
  showPrice,
  usedIngredientIds,
}: ReceiptItemFieldsProps) => {
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const locale = useLocale();

  const tCommon = useTranslations("common");
  const tInventory = useTranslations("inventory");

  const { amount, expiresOn, ingredient, price, unit } = useWatch({
    control,
    name: `items.${index}`,
  });
  const expiresOnDate = useMemo(
    () => (expiresOn ? dayjs.tz(expiresOn, PLATFORM_TIMEZONE) : null),
    [expiresOn],
  );

  const ingredientSearch = useServerSearchOptions<ReceiptIngredientOption>(
    `/api/organizations/${organizationSlug}/ingredients`,
    ingredient ? [ingredient] : [],
  );

  return (
    <ItemStack direction="row">
      <FieldsStack>
        <Autocomplete
          {...ingredientSearch}
          fullWidth
          getOptionDisabled={({ id, recipeId }) =>
            !!recipeId || usedIngredientIds.has(id)
          }
          getOptionLabel={({ name }) => localize(name, locale)}
          isOptionEqualToValue={(option, value) => option.id === value.id}
          onChange={(_, value) => {
            setValue(`items.${index}.ingredient`, value, {
              shouldValidate: isSubmitted,
            });
            setValue(
              `items.${index}.unit`,
              value?.packageQuantity && value.packageUnitCode
                ? "packages"
                : "quantity",
            );
            setValue(`items.${index}.amount`, "");
            setValue(`items.${index}.price`, "");
            setValue(`items.${index}.supplierLotNumber`, "");
          }}
          renderInput={(params) => (
            <TextField
              {...params}
              error={!!errors?.ingredient}
              helperText={errors?.ingredient?.message}
              label={tInventory("receipts.form.ingredient.label")}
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
        <AmountStack direction={{ sm: "row" }}>
          <NumericFormat
            allowNegative={false}
            customInput={TextField}
            decimalScale={3}
            error={!!errors?.amount}
            fullWidth
            helperText={errors?.amount?.message}
            isAllowed={({ floatValue }) =>
              floatValue === undefined ||
              floatValue <= (unit === "packages" ? PACKAGES_MAX : QUANTITY_MAX)
            }
            label={tInventory("receipts.form.amount.label")}
            onValueChange={({ value }) =>
              setValue(`items.${index}.amount`, value, {
                shouldValidate: isSubmitted,
              })
            }
            required
            thousandSeparator=","
            value={amount}
            valueIsNumericString
          />
          <TextField
            disabled={!ingredient}
            fullWidth
            label={tInventory("receipts.form.unit.label")}
            onChange={(event) => {
              setValue(
                `items.${index}.unit`,
                event.target.value as InventoryReceiptItemFormInput["unit"],
              );
              setValue(`items.${index}.amount`, "");
            }}
            select
            value={ingredient ? unit : ""}
          >
            {ingredient?.packageQuantity && ingredient.packageUnitCode && (
              <MenuItem value="packages">
                {tInventory("receipts.form.unit.packages", {
                  quantity: `${format.number(Number(ingredient.packageQuantity), { maximumFractionDigits: 3 })} ${tInventory(`units.${ingredient.packageUnitCode}`)}`,
                })}
              </MenuItem>
            )}
            {ingredient && (
              <MenuItem value="quantity">
                {tInventory(`units.${ingredient.unitCode}`)}
              </MenuItem>
            )}
          </TextField>
        </AmountStack>
        {showPrice && (
          <NumericFormat
            allowNegative={false}
            customInput={TextField}
            decimalScale={2}
            fullWidth
            helperText={
              ingredient?.price == null
                ? tInventory("receipts.form.price.helperText")
                : tInventory("receipts.form.price.current", {
                    price: formatMoney(
                      Number(ingredient.price),
                      ingredient.priceCurrency,
                    ),
                  })
            }
            isAllowed={({ floatValue }) =>
              floatValue === undefined || floatValue <= PRICE_MAX
            }
            label={`${tInventory("receipts.form.price.label")} ${tCommon("optional")}`}
            onValueChange={({ value }) =>
              setValue(`items.${index}.price`, value)
            }
            thousandSeparator=","
            value={price}
            valueIsNumericString
          />
        )}
        <DatePicker
          label={`${tInventory("receipts.form.expiresOn.label")} ${tCommon("optional")}`}
          onChange={(value) =>
            setValue(
              `items.${index}.expiresOn`,
              !value
                ? ""
                : value.isValid()
                  ? value.format("YYYY-MM-DD")
                  : "Invalid Date",
              { shouldValidate: isSubmitted },
            )
          }
          slotProps={{
            field: { clearable: true },
            textField: {
              error: !!errors?.expiresOn,
              fullWidth: true,
              helperText:
                errors?.expiresOn?.message ||
                tInventory("receipts.form.expiresOn.helperText"),
            },
          }}
          timezone={PLATFORM_TIMEZONE}
          value={expiresOnDate}
        />
        <TextField
          error={!!errors?.supplierLotNumber}
          fullWidth
          helperText={
            errors?.supplierLotNumber?.message ||
            tInventory("receipts.form.supplierLotNumber.helperText")
          }
          label={`${tInventory("supplierLotNumber.label")} ${tCommon("optional")}`}
          {...register(`items.${index}.supplierLotNumber`)}
        />
      </FieldsStack>
      <StyledIconButton
        aria-label={tInventory("receipts.form.items.remove")}
        color="error"
        onClick={onRemove}
        size="small"
      >
        <DeleteOutlined fontSize="small" />
      </StyledIconButton>
    </ItemStack>
  );
};

export default ReceiptItemFields;
