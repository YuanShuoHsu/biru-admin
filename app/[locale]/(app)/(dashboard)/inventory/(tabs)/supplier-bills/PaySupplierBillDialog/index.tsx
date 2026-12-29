"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import type { BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";

import {
  PAY_SUPPLIER_BILL_FORM_ID,
  type PaySupplierBillForm,
  usePaySupplierBillFormSchema,
} from "./definitions";

import {
  DATE_FORMAT,
  storeToday,
  toStoreDate,
} from "@/app/[locale]/(app)/(dashboard)/reports/definitions";

import FormBox from "@/components/FormBox";

import { STORE_TIMEZONE } from "@/constants/timezone";

import { zodResolver } from "@hookform/resolvers/zod";

import { useFormatMoney } from "@/hooks/useFormatMoney";

import { DialogContentText, MenuItem, TextField } from "@mui/material";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  PaySupplierBillDto,
  SupplierBill,
  SupplierBillSummary,
} from "@/types/inventory";

import { getSupplierBillEnumOptions } from "@/utils/enumOptions";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

interface PaySupplierBillDialogProps {
  mutate: () => void;
  organizationSlug: string;
  supplierBill: SupplierBillSummary;
}

const PaySupplierBillDialog = ({
  mutate,
  organizationSlug,
  supplierBill,
}: PaySupplierBillDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const formatMoney = useFormatMoney();

  const tInventory = useTranslations("inventory");

  const paySupplierBillFormSchema = usePaySupplierBillFormSchema();
  const {
    control,
    formState: { errors, isSubmitted },
    handleSubmit,
    register,
    setValue,
  } = useForm<PaySupplierBillForm>({
    defaultValues: {
      paidOn: storeToday().format(DATE_FORMAT),
      paymentMethod: "bankTransfer",
    },
    resolver: zodResolver(paySupplierBillFormSchema),
  });

  const [paidOn, paymentMethod] = useWatch({
    control,
    name: ["paidOn", "paymentMethod"],
  });

  const onSubmitHandler = async (values: PaySupplierBillForm) => {
    try {
      setDialog({ confirmLoading: true });

      await fetcher<SupplierBill>(
        `/api/organizations/${organizationSlug}/inventory/supplier-bills/${supplierBill.id}/pay`,
        {
          body: JSON.stringify(values satisfies PaySupplierBillDto),
          headers: { "Content-Type": "application/json" },
          method: "POST",
        },
      );

      enqueueSnackbar(tInventory("supplierBills.actions.pay.success"), {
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
    <FormBox id={PAY_SUPPLIER_BILL_FORM_ID} onSubmit={onSubmit}>
      <DialogContentText>
        {tInventory.rich("supplierBills.actions.pay.description", {
          amount: formatMoney(
            Number(supplierBill.totalAmount),
            supplierBill.priceCurrency,
            { maximumFractionDigits: 2 },
          ),
          bold: (chunks) => <strong>{chunks}</strong>,
          name: supplierBill.supplierName,
        })}
      </DialogContentText>
      <DatePicker
        label={tInventory("supplierBills.paidOn.label")}
        onChange={(value) =>
          setValue(
            "paidOn",
            value?.isValid() ? value.format(DATE_FORMAT) : "",
            { shouldValidate: isSubmitted },
          )
        }
        slotProps={{
          textField: {
            error: !!errors.paidOn,
            fullWidth: true,
            helperText: errors.paidOn?.message,
            required: true,
          },
        }}
        timezone={STORE_TIMEZONE}
        value={paidOn ? toStoreDate(paidOn) : null}
      />
      <TextField
        fullWidth
        label={tInventory("supplierBills.paymentMethod.label")}
        required
        select
        value={paymentMethod}
        {...register("paymentMethod")}
      >
        {getSupplierBillEnumOptions(tInventory).paymentMethod.map(
          ({ label, value }) => (
            <MenuItem key={value} value={value}>
              {label}
            </MenuItem>
          ),
        )}
      </TextField>
    </FormBox>
  );
};

export default PaySupplierBillDialog;
