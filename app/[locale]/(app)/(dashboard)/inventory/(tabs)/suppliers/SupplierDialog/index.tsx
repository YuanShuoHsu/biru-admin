"use client";

import { useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent, useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import {
  hasPaymentTermDays,
  type SupplierForm,
  useSupplierFormSchema,
} from "./definitions";

import FormBox from "@/components/FormBox";
import NumberSpinner from "@/components/NumberSpinner";

import {
  SUPPLIER_LEAD_DAYS_MAX,
  SUPPLIER_PAYMENT_TERM_DAYS_MAX,
} from "@/constants/inventory";

import { zodResolver } from "@hookform/resolvers/zod";

import { useServerSearchOptions } from "@/hooks/useServerSearchOptions";

import {
  Autocomplete,
  Checkbox,
  CircularProgress,
  FormControl,
  FormControlLabel,
  FormHelperText,
  MenuItem,
  TextField,
} from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { paymentTermsValues } from "@/types/api";
import type { Ingredient, Supplier } from "@/types/inventory";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";
import { localize } from "@/utils/locale";

type IngredientOption = Pick<
  Ingredient,
  "id" | "name" | "recipeId" | "supplierId"
>;

interface SupplierDialogProps {
  mutate: () => void;
  organizationSlug: string;
  supplier: Supplier | null;
}

const SupplierDialog = ({
  mutate,
  organizationSlug,
  supplier,
}: SupplierDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const locale = useLocale();

  const tCommon = useTranslations("common");
  const tInventory = useTranslations("inventory");

  const supplierFormSchema = useSupplierFormSchema();
  const {
    control,
    formState: { dirtyFields, errors, isSubmitted },
    handleSubmit,
    register,
    setValue,
  } = useForm<SupplierForm>({
    defaultValues: {
      email: supplier?.email || "",
      ingredientIds: supplier?.ingredients.map(({ id }) => id) || [],
      leadDays: String(supplier?.leadDays ?? ""),
      name: supplier?.name || "",
      note: supplier?.note || "",
      paymentTermDays: String(supplier?.paymentTermDays ?? ""),
      paymentTerms: supplier?.paymentTerms ?? "",
      taxId: supplier?.taxId ?? "",
      telephone: supplier?.telephone || "",
      uniformInvoice: supplier?.uniformInvoice ?? false,
      url: supplier?.url || "",
    },
    resolver: zodResolver(supplierFormSchema),
  });

  const leadDays = useWatch({ control, name: "leadDays" });
  const paymentTermDays = useWatch({ control, name: "paymentTermDays" });
  const paymentTerms = useWatch({ control, name: "paymentTerms" });
  const uniformInvoice = useWatch({ control, name: "uniformInvoice" });

  const [selectedIngredients, setSelectedIngredients] = useState<
    IngredientOption[]
  >(
    supplier?.ingredients.map(({ id, name }) => ({
      id,
      name,
      supplierId: supplier.id,
    })) ?? [],
  );
  const ingredientSearch = useServerSearchOptions(
    `/api/organizations/${organizationSlug}/ingredients`,
    selectedIngredients,
  );

  const action = supplier ? "updateSupplier" : "createSupplier";

  const onSubmitHandler = async (values: SupplierForm) => {
    try {
      setDialog({ confirmLoading: true });

      const body = {
        email: values.email || null,
        ingredientIds: values.ingredientIds,
        leadDays: values.leadDays ? Number(values.leadDays) : null,
        name: values.name,
        note: values.note || null,
        paymentTermDays: hasPaymentTermDays(values.paymentTerms)
          ? Number(values.paymentTermDays)
          : null,
        paymentTerms: values.paymentTerms || null,
        taxId: values.taxId || null,
        telephone: values.telephone || null,
        uniformInvoice: values.uniformInvoice,
        url: values.url || null,
      };

      const changes = {
        ...(dirtyFields.email && { email: body.email }),
        // 整份清單會取代目前的綁定，沒改過就不送，否則會解除別人剛綁上的食材
        ...(dirtyFields.ingredientIds && { ingredientIds: body.ingredientIds }),
        ...(dirtyFields.leadDays && { leadDays: body.leadDays }),
        ...(dirtyFields.name && { name: body.name }),
        ...(dirtyFields.note && { note: body.note }),
        ...((dirtyFields.paymentTermDays || dirtyFields.paymentTerms) && {
          paymentTermDays: body.paymentTermDays,
          paymentTerms: body.paymentTerms,
        }),
        ...(dirtyFields.taxId && { taxId: body.taxId }),
        ...(dirtyFields.telephone && { telephone: body.telephone }),
        ...(dirtyFields.uniformInvoice && {
          uniformInvoice: body.uniformInvoice,
        }),
        ...(dirtyFields.url && { url: body.url }),
      };

      if (supplier && !Object.keys(changes).length) {
        closeDialog();

        return;
      }

      await fetcher<Supplier>(
        supplier
          ? `/api/suppliers/${supplier.id}`
          : `/api/organizations/${organizationSlug}/suppliers`,
        {
          method: supplier ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(supplier ? changes : body),
        },
      );

      enqueueSnackbar(tInventory(`suppliers.actions.${action}.success`), {
        variant: "success",
      });

      closeDialog();

      mutate();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      setDialog({ confirmLoading: false });
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id="supplier-form" onSubmit={onSubmit}>
      <TextField
        error={!!errors.name}
        fullWidth
        helperText={errors.name?.message}
        label={tInventory("suppliers.name.label")}
        placeholder={tInventory("suppliers.name.placeholder")}
        required
        {...register("name")}
      />
      <TextField
        error={!!errors.url}
        fullWidth
        helperText={errors.url?.message}
        label={`${tInventory("suppliers.url.label")} ${tCommon("optional")}`}
        placeholder={tInventory("suppliers.url.placeholder")}
        {...register("url")}
      />
      <TextField
        error={!!errors.telephone}
        fullWidth
        helperText={errors.telephone?.message}
        label={`${tInventory("suppliers.telephone.label")} ${tCommon("optional")}`}
        placeholder={tInventory("suppliers.telephone.placeholder")}
        {...register("telephone")}
      />
      <TextField
        error={!!errors.email}
        fullWidth
        helperText={
          errors.email?.message || tInventory("suppliers.email.helperText")
        }
        label={`${tInventory("suppliers.email.label")} ${tCommon("optional")}`}
        placeholder={tInventory("suppliers.email.placeholder")}
        type="email"
        {...register("email")}
      />
      <NumberSpinner
        clearable
        error={!!errors.leadDays}
        fullWidth
        helperText={
          errors.leadDays?.message ||
          tInventory("suppliers.leadDays.helperText")
        }
        label={`${tInventory("suppliers.leadDays.label")} ${tCommon("optional")}`}
        max={SUPPLIER_LEAD_DAYS_MAX}
        min={0}
        onValueChange={(value) =>
          setValue("leadDays", value != null ? String(value) : "", {
            shouldDirty: true,
            shouldValidate: isSubmitted,
          })
        }
        placeholder={tInventory("suppliers.leadDays.placeholder")}
        value={leadDays ? Number(leadDays) : null}
      />
      <FormControl>
        <FormControlLabel
          control={
            <Checkbox
              checked={uniformInvoice}
              onChange={(_, checked) =>
                setValue("uniformInvoice", checked, { shouldDirty: true })
              }
            />
          }
          label={tInventory("suppliers.uniformInvoice.label")}
        />
        <FormHelperText>
          {tInventory("suppliers.uniformInvoice.hint")}
        </FormHelperText>
      </FormControl>
      <TextField
        error={!!errors.taxId}
        fullWidth
        helperText={errors.taxId?.message}
        label={`${tInventory("suppliers.taxId.label")} ${tCommon("optional")}`}
        slotProps={{ htmlInput: { inputMode: "numeric", maxLength: 8 } }}
        {...register("taxId")}
      />
      <TextField
        fullWidth
        helperText={tInventory("suppliers.paymentTerms.helperText")}
        label={`${tInventory("suppliers.paymentTerms.label")} ${tCommon("optional")}`}
        onChange={(event) =>
          setValue(
            "paymentTerms",
            event.target.value as SupplierForm["paymentTerms"],
            { shouldDirty: true, shouldValidate: isSubmitted },
          )
        }
        select
        value={paymentTerms}
      >
        <MenuItem value="">
          {tInventory("suppliers.paymentTerms.none")}
        </MenuItem>
        {paymentTermsValues.map((value) => (
          <MenuItem key={value} value={value}>
            {tInventory(`suppliers.paymentTerms.options.${value}`)}
          </MenuItem>
        ))}
      </TextField>
      {hasPaymentTermDays(paymentTerms) && (
        <NumberSpinner
          error={!!errors.paymentTermDays}
          fullWidth
          helperText={
            errors.paymentTermDays?.message ||
            tInventory(`suppliers.paymentTermDays.hint.${paymentTerms}`)
          }
          label={tInventory("suppliers.paymentTermDays.label")}
          max={SUPPLIER_PAYMENT_TERM_DAYS_MAX}
          min={0}
          onValueChange={(value) =>
            setValue("paymentTermDays", value != null ? String(value) : "", {
              shouldDirty: true,
              shouldValidate: isSubmitted,
            })
          }
          required
          value={paymentTermDays ? Number(paymentTermDays) : null}
        />
      )}
      <Autocomplete
        {...ingredientSearch}
        disableCloseOnSelect
        fullWidth
        getOptionDisabled={({ recipeId, supplierId }) =>
          !!recipeId || (!!supplierId && supplierId !== supplier?.id)
        }
        getOptionLabel={({ name }) => localize(name, locale)}
        isOptionEqualToValue={(option, value) => option.id === value.id}
        multiple
        onChange={(_, value) => {
          setSelectedIngredients(value);
          setValue(
            "ingredientIds",
            value.map(({ id }) => id),
            { shouldDirty: true, shouldValidate: isSubmitted },
          );
        }}
        renderInput={(params) => (
          <TextField
            {...params}
            label={`${tInventory("suppliers.ingredients.label")} ${tCommon("optional")}`}
            placeholder={tInventory("suppliers.ingredients.placeholder")}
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
        value={selectedIngredients}
      />
      <TextField
        error={!!errors.note}
        fullWidth
        helperText={errors.note?.message}
        label={`${tInventory("suppliers.note.label")} ${tCommon("optional")}`}
        placeholder={tInventory("suppliers.note.placeholder")}
        {...register("note")}
      />
    </FormBox>
  );
};

export default SupplierDialog;
