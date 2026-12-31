"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent, useState } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import useSWR from "swr";

import { useShortfallWarning } from "../../ingredients/useShortfallWarning";
import { ITEMS_MAX } from "../../receipts/InventoryReceiptDialog/definitions";
import {
  type InventoryTransferFormInput,
  type InventoryTransferFormOutput,
  type InventoryTransferItemFormInput,
  useInventoryTransferFormSchema,
} from "./definitions";
import TransferItemFields from "./TransferItemFields";

import FormBox from "@/components/FormBox";
import OrganizationSelectOption from "@/components/OrganizationSelectOption";
import OrganizationSelectStatusChip from "@/components/OrganizationSelectStatusChip";

import { zodResolver } from "@hookform/resolvers/zod";

import { apiClient } from "@/lib/api-client";

import { Add } from "@mui/icons-material";
import {
  Alert,
  Autocomplete,
  Button,
  CircularProgress,
  FormHelperText,
  TextField,
  Typography,
} from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { InventoryTransferStore } from "@/types/inventory";

import { getErrorMessage } from "@/utils/errors";
import type { FetchError } from "@/utils/fetcher";

export const INVENTORY_TRANSFER_FORM_ID = "inventory-transfer-form";

const EMPTY_ITEM: InventoryTransferItemFormInput = {
  amount: "",
  ingredient: null,
  lotId: "",
  unit: "quantity",
};

interface InventoryTransferDialogProps {
  mutate: () => void;
  organizationSlug: string;
}

const InventoryTransferDialog = ({
  mutate,
  organizationSlug,
}: InventoryTransferDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const [idempotencyKey] = useState(() => crypto.randomUUID());

  const tCommon = useTranslations("common");
  const tInventory = useTranslations("inventory");

  const inventoryTransferFormSchema = useInventoryTransferFormSchema();

  const warnShortfalls = useShortfallWarning();

  const { data: stores, isLoading: loadingStores } = useSWR<
    InventoryTransferStore[]
  >(`/api/organizations/${organizationSlug}/inventory/transfers/stores`);

  const {
    control,
    formState: { errors, isSubmitted },
    handleSubmit,
    register,
    setValue,
  } = useForm<InventoryTransferFormInput, unknown, InventoryTransferFormOutput>(
    {
      defaultValues: { items: [EMPTY_ITEM], note: "", toOrganizationId: "" },
      resolver: zodResolver(inventoryTransferFormSchema),
    },
  );

  const { append, fields, remove } = useFieldArray({ control, name: "items" });

  const toOrganizationId = useWatch({ control, name: "toOrganizationId" });
  const toStore = stores?.find(({ id }) => id === toOrganizationId) ?? null;

  const onSubmitHandler = async (values: InventoryTransferFormOutput) => {
    try {
      setDialog({ confirmLoading: true });

      const { data } = await apiClient.POST(
        "/api/organizations/{organizationSlug}/inventory/transfers",
        {
          params: {
            header: { "Idempotency-Key": idempotencyKey },
            path: { organizationSlug },
          },
          body: {
            items: values.items.map(({ amount, ingredient, lotId, unit }) => ({
              ingredientId: ingredient.id,
              ...(lotId && { lotId }),
              ...(unit === "packages"
                ? { packages: amount }
                : { quantity: amount }),
            })),
            note: values.note || null,
            toOrganizationId: values.toOrganizationId,
          },
        },
      );

      enqueueSnackbar(tInventory("transfers.actions.create.success"), {
        variant: "success",
      });
      warnShortfalls(data?.shortfalls ?? []);

      closeDialog();

      mutate();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      if ((error as FetchError).info?.code === "transferIdempotencyConflict") {
        closeDialog();

        mutate();
      } else setDialog({ confirmLoading: false });
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id={INVENTORY_TRANSFER_FORM_ID} onSubmit={onSubmit}>
      <Alert severity="info">
        {tInventory("transfers.form.invoiceNotice")}
      </Alert>
      <Autocomplete
        fullWidth
        getOptionKey={({ id }) => id}
        getOptionLabel={({ name }) => name}
        isOptionEqualToValue={(option, value) => option.id === value.id}
        loading={loadingStores}
        noOptionsText={tInventory("transfers.form.toStore.empty")}
        onChange={(_, value) =>
          setValue("toOrganizationId", value?.id ?? "", {
            shouldValidate: isSubmitted,
          })
        }
        options={stores ?? []}
        renderInput={(params) => (
          <TextField
            {...params}
            error={!!errors.toOrganizationId}
            helperText={errors.toOrganizationId?.message}
            label={tInventory("transfers.form.toStore.label")}
            required
            slotProps={{
              ...params.slotProps,
              input: {
                ...params.slotProps.input,
                endAdornment: (
                  <>
                    {toStore && (
                      <OrganizationSelectStatusChip organization={toStore} />
                    )}
                    {loadingStores && (
                      <CircularProgress color="inherit" size={20} />
                    )}
                    {params.slotProps.input.endAdornment}
                  </>
                ),
              },
            }}
          />
        )}
        renderOption={({ key, ...props }, store) => (
          <li key={key} {...props}>
            <OrganizationSelectOption organization={store} />
          </li>
        )}
        value={toStore}
      />
      <Typography variant="subtitle2">
        {tInventory("transfers.items.label")}
      </Typography>
      {(errors.items?.message ?? errors.items?.root?.message) && (
        <FormHelperText error>
          {errors.items?.message ?? errors.items?.root?.message}
        </FormHelperText>
      )}
      {fields.map(({ id }, index) => (
        <TransferItemFields
          control={control}
          errors={errors.items?.[index]}
          index={index}
          isSubmitted={isSubmitted}
          key={id}
          onRemove={() => remove(index)}
          organizationSlug={organizationSlug}
          setValue={setValue}
        />
      ))}
      <Button
        disabled={fields.length >= ITEMS_MAX}
        onClick={() => append(EMPTY_ITEM)}
        startIcon={<Add />}
        variant="outlined"
      >
        {tInventory("transfers.form.items.add")}
      </Button>
      <TextField
        error={!!errors.note}
        fullWidth
        helperText={errors.note?.message}
        label={`${tInventory("transfers.note.label")} ${tCommon("optional")}`}
        multiline
        {...register("note")}
      />
    </FormBox>
  );
};

export default InventoryTransferDialog;
