"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import {
  type Control,
  type FieldErrors,
  type UseFormSetValue,
  useWatch,
} from "react-hook-form";
import { NumericFormat } from "react-number-format";
import useSWR from "swr";

import type {
  InventoryTransferFormInput,
  InventoryTransferItemFormInput,
} from "./definitions";

import {
  PACKAGES_MAX,
  QUANTITY_MAX,
} from "@/app/[locale]/(app)/(dashboard)/inventory/(tabs)/receipts/InventoryReceiptDialog/definitions";

import { PLATFORM_TIMEZONE } from "@/constants/timezone";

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

import type { Ingredient, IngredientLot } from "@/types/inventory";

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

interface TransferItemFieldsProps {
  control: Control<InventoryTransferFormInput>;
  errors?: FieldErrors<InventoryTransferItemFormInput>;
  index: number;
  isSubmitted: boolean;
  onRemove: () => void;
  organizationSlug: string;
  setValue: UseFormSetValue<InventoryTransferFormInput>;
}

const TransferItemFields = ({
  control,
  errors,
  index,
  isSubmitted,
  onRemove,
  organizationSlug,
  setValue,
}: TransferItemFieldsProps) => {
  const format = useFormatter();
  const locale = useLocale();

  const tCommon = useTranslations("common");
  const tInventory = useTranslations("inventory");

  const { amount, ingredient, lotId, unit } = useWatch({
    control,
    name: `items.${index}`,
  });

  const ingredientSearch = useServerSearchOptions<Ingredient>(
    `/api/organizations/${organizationSlug}/ingredients`,
    ingredient ? [ingredient] : [],
  );

  const { data: lots = [] } = useSWR<IngredientLot[]>(
    ingredient && `/api/ingredients/${ingredient.id}/lots`,
  );
  const availableLots = lots.filter(
    ({ heldAt, remaining }) => !heldAt && Number(remaining) > 0,
  );

  const formatQuantity = (quantity: string) =>
    ingredient
      ? `${format.number(Number(quantity), { maximumFractionDigits: 3 })} ${tInventory(`units.${ingredient.unitCode}`)}`
      : "";

  const getLotLabel = ({
    expiresOn,
    openedAt,
    remaining,
    supplierLotNumber,
  }: IngredientLot) =>
    [
      expiresOn
        ? tInventory("transfers.lots.expiresOn", {
            date: format.dateTime(
              dayjs.tz(expiresOn, PLATFORM_TIMEZONE).toDate(),
              "date",
            ),
          })
        : tInventory("transfers.lots.noExpiry"),
      ...(supplierLotNumber
        ? [
            tInventory("transfers.lots.supplierLotNumber", {
              number: supplierLotNumber,
            }),
          ]
        : []),
      ...(openedAt ? [tInventory("transfers.lots.opened")] : []),
      tInventory("transfers.lots.remaining", {
        quantity: formatQuantity(remaining),
      }),
    ].join(tCommon("delimiter"));

  return (
    <ItemStack direction="row">
      <FieldsStack>
        <Autocomplete
          {...ingredientSearch}
          fullWidth
          getOptionDisabled={({ unlimitedStock }) => unlimitedStock}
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
            setValue(`items.${index}.lotId`, "");
          }}
          renderInput={(params) => (
            <TextField
              {...params}
              error={!!errors?.ingredient}
              helperText={
                errors?.ingredient?.message ??
                (ingredient &&
                  tInventory("transfers.form.stock", {
                    quantity: formatQuantity(ingredient.inventoryLevel),
                  }))
              }
              label={tInventory("transfers.form.ingredient.label")}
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
        <TextField
          disabled={!ingredient}
          fullWidth
          label={tInventory("transfers.form.lot.label")}
          onChange={(event) =>
            setValue(`items.${index}.lotId`, event.target.value, {
              shouldValidate: isSubmitted,
            })
          }
          select
          slotProps={{
            inputLabel: { shrink: true },
            select: { displayEmpty: true },
          }}
          value={availableLots.some(({ id }) => id === lotId) ? lotId : ""}
        >
          <MenuItem value="">{tInventory("transfers.form.lot.auto")}</MenuItem>
          {availableLots.map((lot) => (
            <MenuItem key={lot.id} value={lot.id}>
              {getLotLabel(lot)}
            </MenuItem>
          ))}
        </TextField>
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
            label={tInventory("transfers.quantity.label")}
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
                event.target.value as InventoryTransferItemFormInput["unit"],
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
      </FieldsStack>
      <StyledIconButton
        aria-label={tInventory("transfers.form.items.remove")}
        color="error"
        onClick={onRemove}
        size="small"
      >
        <DeleteOutlined fontSize="small" />
      </StyledIconButton>
    </ItemStack>
  );
};

export default TransferItemFields;
