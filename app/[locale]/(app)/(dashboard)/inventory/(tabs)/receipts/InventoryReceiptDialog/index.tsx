"use client";

import dayjs from "dayjs";
import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent, useMemo, useState } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import useSWR from "swr";

import {
  type InventoryReceiptFormInput,
  type InventoryReceiptFormOutput,
  type InventoryReceiptItemFormInput,
  ITEMS_MAX,
  type ReceiptIngredientOption,
  useInventoryReceiptFormSchema,
} from "./definitions";
import ReceiptItemFields from "./ReceiptItemFields";

import FormBox from "@/components/FormBox";

import { UNIT_FACTORS } from "@/constants/inventory";
import { STORE_TIMEZONE } from "@/constants/timezone";

import { zodResolver } from "@hookform/resolvers/zod";

import { useServerSearchOptions } from "@/hooks/useServerSearchOptions";

import { apiClient } from "@/lib/api-client";

import { Add, PlaylistAdd } from "@mui/icons-material";
import {
  Alert,
  Autocomplete,
  Button,
  CircularProgress,
  FormHelperText,
  Link,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { DateTimePicker } from "@mui/x-date-pickers/DateTimePicker";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  InventoryReceiptSuggestion,
  PurchaseOrder,
  PurchaseOrderListResponse,
  Supplier,
} from "@/types/inventory";

import { getErrorMessage } from "@/utils/errors";
import type { FetchError } from "@/utils/fetcher";
import { getHref } from "@/utils/href";

export const INVENTORY_RECEIPT_FORM_ID = "inventory-receipt-form";

const EMPTY_ITEM: InventoryReceiptItemFormInput = {
  amount: "",
  expiresOn: "",
  ingredient: null,
  price: "",
  supplierLotNumber: "",
  unit: "quantity",
};

const toPurchaseOrderItems = ({ items, priceCurrency }: PurchaseOrder) =>
  items.flatMap<InventoryReceiptItemFormInput>(
    ({
      ingredientId,
      ingredientName,
      ingredientPackageQuantity,
      ingredientPackageUnitCode,
      ingredientPrice,
      ingredientSupplierId,
      packageQuantity,
      packageUnitCode,
      quantity,
      receivedQuantity,
      unitCode,
    }) => {
      const packageSize = Number(
        (
          (Number(packageQuantity) * UNIT_FACTORS[packageUnitCode]) /
          UNIT_FACTORS[unitCode]
        ).toFixed(6),
      );
      const remaining = Number(
        (Number(quantity) * packageSize - Number(receivedQuantity)).toFixed(3),
      );
      const remainingPackages = remaining / packageSize;
      const inPackages =
        Number(ingredientPackageQuantity) === Number(packageQuantity) &&
        ingredientPackageUnitCode === packageUnitCode &&
        Number.isInteger(remainingPackages);

      return remaining > 0
        ? {
            ...EMPTY_ITEM,
            amount: String(inPackages ? remainingPackages : remaining),
            unit: inPackages ? "packages" : "quantity",
            ingredient: {
              id: ingredientId,
              name: ingredientName,
              packageQuantity: ingredientPackageQuantity,
              packageUnitCode: ingredientPackageUnitCode,
              price: ingredientPrice,
              priceCurrency,
              supplierId: ingredientSupplierId,
              unitCode,
            },
          }
        : [];
    },
  );

interface InventoryReceiptDialogProps {
  canUpdateInventory: boolean;
  canViewPurchasing: boolean;
  mutate: () => void;
  organizationSlug: string;
  purchaseOrder?: PurchaseOrder;
}

const InventoryReceiptDialog = ({
  canUpdateInventory,
  canViewPurchasing,
  mutate,
  organizationSlug,
  purchaseOrder,
}: InventoryReceiptDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const [idempotencyKey] = useState(() => crypto.randomUUID());

  const tCommon = useTranslations("common");
  const tInventory = useTranslations("inventory");

  const inventoryReceiptFormSchema = useInventoryReceiptFormSchema();

  const purchaseOrderItems = purchaseOrder
    ? toPurchaseOrderItems(purchaseOrder)
    : [];

  const {
    control,
    formState: { errors, isSubmitted },
    handleSubmit,
    register,
    setValue,
  } = useForm<InventoryReceiptFormInput, unknown, InventoryReceiptFormOutput>({
    defaultValues: {
      items: purchaseOrderItems.length ? purchaseOrderItems : [EMPTY_ITEM],
      note: "",
      receivedAt: null,
      supplierId: "",
    },
    resolver: zodResolver(inventoryReceiptFormSchema),
  });

  const { append, fields, remove, replace } = useFieldArray({
    control,
    name: "items",
  });

  const [items, receivedAt] = useWatch({
    control,
    name: ["items", "receivedAt"],
  });
  const receivedAtDate = useMemo(
    () => (receivedAt ? dayjs(receivedAt) : null),
    [receivedAt],
  );

  const [supplier, setSupplier] = useState<Supplier | null>(null);
  const supplierSearch = useServerSearchOptions(
    canViewPurchasing
      ? `/api/organizations/${organizationSlug}/suppliers`
      : null,
    supplier ? [supplier] : [],
  );

  const { data: suggestions = [] } = useSWR<InventoryReceiptSuggestion[]>(
    supplier &&
      `/api/organizations/${organizationSlug}/inventory/receipts/suggestions?supplierId=${supplier.id}`,
  );
  const { data: undeliveredOrders } = useSWR<PurchaseOrderListResponse>(
    supplier &&
      `/api/organizations/${organizationSlug}/inventory/purchase-orders?supplierId=${supplier.id}&filterField=status&filterOperator=isAnyOf&filterValue=submitted,partiallyReceived&limit=100`,
  );
  const filledItems = items.filter(
    ({ amount, expiresOn, ingredient, supplierLotNumber }) =>
      ingredient || amount || expiresOn || supplierLotNumber,
  );
  const newSuggestions = suggestions
    .filter(({ id }) => !items.some(({ ingredient }) => ingredient?.id === id))
    .slice(0, ITEMS_MAX - filledItems.length);

  const receiptSupplierId = purchaseOrder
    ? purchaseOrder.supplierId
    : (supplier?.id ?? null);
  const acceptsPrice = (ingredient: ReceiptIngredientOption | null) =>
    canUpdateInventory &&
    !!ingredient?.packageQuantity &&
    !!ingredient.packageUnitCode &&
    ingredient.supplierId !== undefined &&
    ingredient.supplierId === receiptSupplierId;

  const handleApplySuggestions = () =>
    replace([
      ...filledItems,
      ...newSuggestions.map((suggestion) => ({
        ...EMPTY_ITEM,
        ingredient: { ...suggestion, supplierId: supplier?.id ?? null },
        unit:
          suggestion.packageQuantity && suggestion.packageUnitCode
            ? ("packages" as const)
            : ("quantity" as const),
      })),
    ]);

  const onSubmitHandler = async (values: InventoryReceiptFormOutput) => {
    try {
      setDialog({ confirmLoading: true });

      await apiClient.POST(
        "/api/organizations/{organizationSlug}/inventory/receipts",
        {
          params: {
            header: { "Idempotency-Key": idempotencyKey },
            path: { organizationSlug },
          },
          body: {
            items: values.items.map(
              ({
                amount,
                expiresOn,
                ingredient,
                price,
                supplierLotNumber,
                unit,
              }) => ({
                ingredientId: ingredient.id,
                ...(unit === "packages"
                  ? { packages: amount }
                  : { quantity: amount }),
                ...(expiresOn && { expiresOn }),
                ...(price && acceptsPrice(ingredient) && { price }),
                ...(supplierLotNumber && { supplierLotNumber }),
              }),
            ),
            note: values.note || null,
            ...(purchaseOrder && { purchaseOrderId: purchaseOrder.id }),
            ...(values.receivedAt && { receivedAt: values.receivedAt }),
            ...(values.supplierId && { supplierId: values.supplierId }),
          },
        },
      );

      enqueueSnackbar(tInventory("receipts.actions.create.success"), {
        variant: "success",
      });

      closeDialog();

      mutate();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      if ((error as FetchError).info?.code === "idempotencyConflict") {
        closeDialog();

        mutate();
      } else setDialog({ confirmLoading: false });
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id={INVENTORY_RECEIPT_FORM_ID} onSubmit={onSubmit}>
      {purchaseOrder?.supplierName && (
        <TextField
          disabled
          fullWidth
          label={tInventory("receipts.supplierName.label")}
          value={purchaseOrder.supplierName}
        />
      )}
      {canViewPurchasing && !purchaseOrder && (
        <Autocomplete
          {...supplierSearch}
          fullWidth
          getOptionLabel={({ name }) => name}
          isOptionEqualToValue={(option, value) => option.id === value.id}
          onChange={(_, value) => {
            setSupplier(value);
            setValue("supplierId", value?.id ?? "");
          }}
          renderInput={(params) => (
            <TextField
              {...params}
              label={`${tInventory("receipts.supplierName.label")} ${tCommon("optional")}`}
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
          value={supplier}
        />
      )}
      {!!undeliveredOrders?.data.length && (
        <Alert severity="warning">
          {tInventory("receipts.form.undeliveredOrders")}
          <Stack>
            {undeliveredOrders.data.map(
              ({ createdAt, id, status, submittedAt }) => (
                <Link
                  href={getHref(`/inventory/purchase-orders/${id}`, {
                    organization: organizationSlug,
                  })}
                  key={id}
                  onClick={closeDialog}
                >
                  {`${format.dateTime(new Date(submittedAt ?? createdAt), "short")}${tCommon("parenthesisOpen")}${tInventory(`purchaseOrders.status.options.${status}`)}${tCommon("parenthesisClose")}`}
                </Link>
              ),
            )}
          </Stack>
        </Alert>
      )}
      <DateTimePicker
        disableFuture
        label={`${tInventory("receipts.receivedAt.label")} ${tCommon("optional")}`}
        onChange={(date) =>
          setValue(
            "receivedAt",
            !date ? null : date.isValid() ? date.toISOString() : "Invalid Date",
            { shouldValidate: isSubmitted },
          )
        }
        slotProps={{
          field: { clearable: true },
          textField: {
            error: !!errors.receivedAt,
            fullWidth: true,
            helperText:
              errors.receivedAt?.message ??
              tInventory("receipts.form.receivedAt.helperText"),
          },
        }}
        timezone={STORE_TIMEZONE}
        value={receivedAtDate}
      />
      <Typography variant="subtitle2">
        {tInventory("receipts.items.label")}
      </Typography>
      {purchaseOrder && (
        <FormHelperText>
          {tInventory("receipts.form.purchaseOrder.helperText")}
        </FormHelperText>
      )}
      {newSuggestions.length > 0 && (
        <Button
          onClick={handleApplySuggestions}
          startIcon={<PlaylistAdd />}
          variant="outlined"
        >
          {tInventory("receipts.form.suggestions", {
            count: newSuggestions.length,
          })}
        </Button>
      )}
      {errors.items?.message && (
        <FormHelperText error>{errors.items.message}</FormHelperText>
      )}
      {fields.map(({ id }, index) => (
        <ReceiptItemFields
          control={control}
          errors={errors.items?.[index]}
          index={index}
          isSubmitted={isSubmitted}
          key={id}
          onRemove={() => remove(index)}
          organizationSlug={organizationSlug}
          register={register}
          setValue={setValue}
          showPrice={acceptsPrice(items[index]?.ingredient ?? null)}
          usedIngredientIds={
            new Set(
              items.flatMap(({ ingredient }, itemIndex) =>
                itemIndex !== index && ingredient ? ingredient.id : [],
              ),
            )
          }
        />
      ))}
      <Button
        disabled={fields.length >= ITEMS_MAX}
        onClick={() => append(EMPTY_ITEM)}
        startIcon={<Add />}
        variant="outlined"
      >
        {tInventory("receipts.form.items.add")}
      </Button>
      <TextField
        error={!!errors.note}
        fullWidth
        helperText={errors.note?.message}
        label={`${tInventory("receipts.note.label")} ${tCommon("optional")}`}
        multiline
        {...register("note")}
      />
    </FormBox>
  );
};

export default InventoryReceiptDialog;
