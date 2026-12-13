"use client";

import { useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent, useState } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { NumericFormat } from "react-number-format";
import useSWR from "swr";

import {
  ITEMS_MAX,
  type PurchaseOrderForm,
  QUANTITY_MAX,
  usePurchaseOrderFormSchema,
} from "./definitions";

import FormBox from "@/components/FormBox";

import { zodResolver } from "@hookform/resolvers/zod";

import { useServerSearchOptions } from "@/hooks/useServerSearchOptions";

import { Add, DeleteOutlined } from "@mui/icons-material";
import {
  Autocomplete,
  Button,
  CircularProgress,
  FormHelperText,
  IconButton,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  CreatePurchaseOrderDto,
  PurchaseOrder,
  Supplier,
  UpdatePurchaseOrderDto,
} from "@/types/inventory";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";
import { localize } from "@/utils/locale";

const ItemRowStack = styled(Stack)(({ theme }) => ({
  alignItems: "flex-start",
  gap: theme.spacing(1),
}));

const IngredientTextField = styled(TextField)({
  flex: 2,
  minWidth: 0,
});

const QuantityTextField = styled(TextField)({
  flex: 1,
  minWidth: 0,
});

const StyledIconButton = styled(IconButton)(({ theme }) => ({
  marginTop: theme.spacing(1),
}));

const EMPTY_ITEM: PurchaseOrderForm["items"][number] = {
  ingredientId: "",
  quantity: "",
};

interface PurchaseOrderDialogProps {
  onError?: () => void;
  onSaved: (purchaseOrder: PurchaseOrder) => void;
  organizationSlug: string;
  purchaseOrder?: PurchaseOrder;
}

const PurchaseOrderDialog = ({
  onError,
  onSaved,
  organizationSlug,
  purchaseOrder,
}: PurchaseOrderDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const locale = useLocale();

  const tCommon = useTranslations("common");
  const tInventory = useTranslations("inventory");

  const purchaseOrderFormSchema = usePurchaseOrderFormSchema();

  const {
    control,
    formState: { errors, isSubmitted },
    handleSubmit,
    register,
    setValue,
  } = useForm<PurchaseOrderForm>({
    defaultValues: {
      items: purchaseOrder?.items.map(({ ingredientId, quantity }) => ({
        ingredientId,
        quantity: String(Number(quantity)),
      })) ?? [EMPTY_ITEM],
      note: purchaseOrder?.note ?? "",
      supplierId: purchaseOrder?.supplierId ?? "",
    },
    resolver: zodResolver(purchaseOrderFormSchema),
  });

  const { append, fields, remove, replace } = useFieldArray({
    control,
    name: "items",
  });

  const items = useWatch({ control, name: "items" });

  const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(
    null,
  );
  const supplierSearch = useServerSearchOptions(
    purchaseOrder ? null : `/api/organizations/${organizationSlug}/suppliers`,
    selectedSupplier ? [selectedSupplier] : [],
  );

  const { data: currentSupplier } = useSWR(
    purchaseOrder?.supplierId && `/api/suppliers/${purchaseOrder.supplierId}`,
    (url: string) => fetcher<Supplier>(url),
  );

  const supplier = purchaseOrder ? currentSupplier : selectedSupplier;

  const ingredientOptions = [
    ...(supplier?.ingredients ?? []),
    ...(purchaseOrder?.items ?? [])
      .filter(
        ({ ingredientId }) =>
          !supplier?.ingredients.some(({ id }) => id === ingredientId),
      )
      .map(({ ingredientId, ingredientName }) => ({
        id: ingredientId,
        name: ingredientName,
      })),
  ];

  const onSubmitHandler = async (values: PurchaseOrderForm) => {
    const path = `/api/organizations/${organizationSlug}/inventory/purchase-orders`;

    // 帶明細時後端會整份替換，並把每項單價與包裝規格改成食材目前的值，所以明細沒改就不送
    const itemsChanged =
      !purchaseOrder ||
      values.items.length !== purchaseOrder.items.length ||
      values.items.some(
        ({ ingredientId, quantity }, index) =>
          ingredientId !== purchaseOrder.items[index].ingredientId ||
          Number(quantity) !== Number(purchaseOrder.items[index].quantity),
      );

    const body = {
      items: itemsChanged ? values.items : undefined,
      note: values.note || null,
    } satisfies UpdatePurchaseOrderDto;

    try {
      setDialog({ confirmLoading: true });

      if (purchaseOrder) {
        const latest = await fetcher<PurchaseOrder>(
          `${path}/${purchaseOrder.id}`,
        );

        // 每日排程會把品項補進既有草稿，整份替換前確認沒有人在對話框開著時改過
        if (latest.updatedAt !== purchaseOrder.updatedAt)
          throw new Error(tInventory("purchaseOrders.actions.update.stale"));
      }

      const saved = await fetcher<PurchaseOrder>(
        purchaseOrder ? `${path}/${purchaseOrder.id}` : path,
        {
          body: JSON.stringify(
            purchaseOrder
              ? body
              : ({
                  items: values.items,
                  note: body.note,
                  supplierId: values.supplierId,
                } satisfies CreatePurchaseOrderDto),
          ),
          headers: { "Content-Type": "application/json" },
          method: purchaseOrder ? "PATCH" : "POST",
        },
      );

      enqueueSnackbar(
        tInventory(
          `purchaseOrders.actions.${purchaseOrder ? "update" : "create"}.success`,
        ),
        { variant: "success" },
      );

      closeDialog();

      onSaved(saved);
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      setDialog({ confirmLoading: false });

      onError?.();
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id="purchase-order-form" onSubmit={onSubmit}>
      {purchaseOrder ? (
        <TextField
          disabled
          fullWidth
          label={tInventory("purchaseOrders.supplierName.label")}
          value={purchaseOrder.supplierName ?? ""}
        />
      ) : (
        <Autocomplete
          {...supplierSearch}
          fullWidth
          getOptionLabel={({ name }) => name}
          isOptionEqualToValue={(option, value) => option.id === value.id}
          onChange={(_, value) => {
            setSelectedSupplier(value);
            setValue("supplierId", value?.id ?? "", {
              shouldValidate: isSubmitted,
            });
            replace([EMPTY_ITEM]);
          }}
          renderInput={(params) => (
            <TextField
              {...params}
              error={!!errors.supplierId}
              helperText={errors.supplierId?.message}
              label={tInventory("purchaseOrders.supplierName.label")}
              required
              slotProps={{
                ...params.slotProps,
                input: {
                  ...params.slotProps.input,
                  endAdornment: (
                    <>
                      {supplierSearch.loading && (
                        <CircularProgress color="inherit" size={20} />
                      )}
                      {params.slotProps.input.endAdornment}
                    </>
                  ),
                },
              }}
            />
          )}
          value={selectedSupplier}
        />
      )}
      <Typography variant="subtitle2">
        {tInventory("purchaseOrders.items.label")}
      </Typography>
      {supplier && !supplier.ingredients.length && (
        <FormHelperText>
          {tInventory("purchaseOrders.items.noIngredients")}
        </FormHelperText>
      )}
      {errors.items?.message && (
        <FormHelperText error>{errors.items.message}</FormHelperText>
      )}
      {fields.map(({ id }, index) => (
        <ItemRowStack direction="row" key={id}>
          <IngredientTextField
            disabled={!supplier}
            error={!!errors.items?.[index]?.ingredientId}
            helperText={errors.items?.[index]?.ingredientId?.message}
            label={tInventory("ingredients.name.label")}
            onChange={(event) =>
              setValue(`items.${index}.ingredientId`, event.target.value, {
                shouldValidate: isSubmitted,
              })
            }
            required
            select
            value={items[index]?.ingredientId ?? ""}
          >
            {ingredientOptions.map((option) => (
              <MenuItem
                disabled={items.some(
                  ({ ingredientId }, itemIndex) =>
                    itemIndex !== index && ingredientId === option.id,
                )}
                key={option.id}
                value={option.id}
              >
                {localize(option.name, locale)}
              </MenuItem>
            ))}
          </IngredientTextField>
          <NumericFormat
            allowNegative={false}
            customInput={QuantityTextField}
            decimalScale={3}
            error={!!errors.items?.[index]?.quantity}
            helperText={errors.items?.[index]?.quantity?.message}
            isAllowed={({ floatValue }) =>
              floatValue === undefined || floatValue <= QUANTITY_MAX
            }
            label={tInventory("purchaseOrders.items.quantity.label")}
            onValueChange={({ value }) =>
              setValue(`items.${index}.quantity`, value, {
                shouldValidate: isSubmitted,
              })
            }
            required
            thousandSeparator=","
            value={items[index]?.quantity ?? ""}
            valueIsNumericString
          />
          <StyledIconButton
            aria-label={tInventory("purchaseOrders.items.remove")}
            color="error"
            disabled={!supplier}
            onClick={() => remove(index)}
            size="small"
          >
            <DeleteOutlined fontSize="small" />
          </StyledIconButton>
        </ItemRowStack>
      ))}
      <Button
        disabled={!supplier || fields.length >= ITEMS_MAX}
        onClick={() => append(EMPTY_ITEM)}
        startIcon={<Add />}
        variant="outlined"
      >
        {tInventory("purchaseOrders.items.add")}
      </Button>
      <TextField
        fullWidth
        label={`${tInventory("purchaseOrders.note.label")} ${tCommon("optional")}`}
        multiline
        {...register("note")}
      />
    </FormBox>
  );
};

export default PurchaseOrderDialog;
