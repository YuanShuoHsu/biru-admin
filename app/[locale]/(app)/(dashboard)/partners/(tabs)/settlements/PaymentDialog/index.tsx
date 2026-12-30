"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import type { BaseSyntheticEvent } from "react";
import { useForm, useWatch } from "react-hook-form";

import { type PaymentForm, usePaymentFormSchema } from "./definitions";

import DetailsCard from "@/components/DetailsCard";
import FormBox from "@/components/FormBox";

import { STORE_TIMEZONE } from "@/constants/timezone";

import { zodResolver } from "@hookform/resolvers/zod";

import { useFormatMoney } from "@/hooks/useFormatMoney";

import { apiClient } from "@/lib/api-client";

import { DialogContentText } from "@mui/material";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { PartnerSettlement } from "@/types/partners";

import { getErrorMessage } from "@/utils/errors";

import {
  storeToday,
  toStoreDate,
} from "@/app/[locale]/(app)/(dashboard)/reports/definitions";

export const PAYMENT_FORM_ID = "partner-settlement-payment-form";

const AMOUNT_FIELDS = [
  "payable",
  "withholdingTax",
  "healthSupplement",
  "netPay",
] as const;

interface PaymentDialogProps {
  mutate: () => void;
  settlement: PartnerSettlement;
}

const PaymentDialog = ({ mutate, settlement }: PaymentDialogProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const formatMoney = useFormatMoney();

  const tPartners = useTranslations("partners");

  const paymentFormSchema = usePaymentFormSchema();
  const {
    control,
    formState: { errors, isSubmitted },
    handleSubmit,
    setValue,
  } = useForm<PaymentForm>({
    defaultValues: { paidOn: storeToday().format("YYYY-MM-DD") },
    resolver: zodResolver(paymentFormSchema),
  });

  const paidOn = useWatch({ control, name: "paidOn" });

  const onSubmitHandler = async (body: PaymentForm) => {
    try {
      setDialog({ confirmLoading: true });

      await apiClient.PUT("/api/partner-settlements/{settlementId}/payment", {
        body,
        params: { path: { settlementId: settlement.id } },
      });

      enqueueSnackbar(
        tPartners("settlements.actions.pay.success", {
          name: settlement.partnerName,
        }),
        { variant: "success" },
      );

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
    <FormBox id={PAYMENT_FORM_ID} onSubmit={onSubmit}>
      <DialogContentText>
        {tPartners("settlements.actions.pay.hint")}
      </DialogContentText>
      <DetailsCard
        items={[
          {
            key: "partner",
            label: tPartners("settlements.partner"),
            value: settlement.partnerName,
          },
          ...AMOUNT_FIELDS.map((field) => ({
            key: field,
            label: tPartners(`settlements.${field}`),
            value:
              settlement[field] === null
                ? null
                : formatMoney(settlement[field], settlement.currency),
          })),
        ]}
      />
      <DatePicker
        disableFuture
        label={tPartners("settlements.paidOn.label")}
        onChange={(value) =>
          setValue(
            "paidOn",
            !value
              ? ""
              : value.isValid()
                ? value.format("YYYY-MM-DD")
                : "Invalid Date",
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
    </FormBox>
  );
};

export default PaymentDialog;
