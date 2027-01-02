"use client";

import { useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import useSWR from "swr";

import {
  type PrepaidRefundFormInput,
  type PrepaidRefundFormOutput,
  usePrepaidRefundFormSchema,
} from "./definitions";

import BuyerConsentField from "@/components/BuyerConsentField";
import CheckboxesGroup from "@/components/CheckboxesGroup";
import FormBox from "@/components/FormBox";

import { zodResolver } from "@hookform/resolvers/zod";

import { useFormatMoney } from "@/hooks/useFormatMoney";
import { useNotifyInvoiceFailure } from "@/hooks/useNotifyInvoiceFailure";

import {
  Alert,
  DialogContentText,
  Divider,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { staffRefundReasonCodeValues } from "@/types/api";
import type { OrderRefund } from "@/types/orders";
import type {
  CreatePrepaidRefundDto,
  PrepaidPurchase,
  PrepaidRefundPreview,
} from "@/types/prepaid";

import { getErrorMessage } from "@/utils/errors";
import { type FetchError, fetcher } from "@/utils/fetcher";
import { localize } from "@/utils/locale";

const sumAmounts = (refunds: OrderRefund[]) =>
  refunds.reduce((sum, { amount }) => sum + Number(amount), 0);

const TotalStack = styled(Stack)({
  alignItems: "center",
  justifyContent: "space-between",
});

const StyledTypography = styled(Typography)({
  fontWeight: "bold",
});

export const PREPAID_REFUND_FORM_ID = "prepaid-refund-form";

interface PrepaidRefundDialogProps {
  mutate: () => void;
  purchase: PrepaidPurchase;
}

const PrepaidRefundDialog = ({
  mutate,
  purchase: { confirmationNumber, orderId, planName, userEmail, userName },
}: PrepaidRefundDialogProps) => {
  const { closeDialog, confirmLoading, setDialog } = useDialogStore(
    (state) => state,
  );

  const formatMoney = useFormatMoney();
  const notifyInvoiceFailure = useNotifyInvoiceFailure();

  const locale = useLocale();

  const tOrders = useTranslations("orders");
  const tPrepaid = useTranslations("prepaid");

  const refundsPath = `/api/prepaid-purchases/${orderId}/refunds`;

  const [setNumbers, setSetNumbers] = useState<string[]>([]);

  const {
    data: preview,
    error: previewError,
    isValidating,
    mutate: mutatePreview,
  } = useSWR<PrepaidRefundPreview>(
    setNumbers.length
      ? `${refundsPath}/preview?${new URLSearchParams(
          setNumbers.map((setNumber) => ["setNumbers", setNumber]),
        )}`
      : `${refundsPath}/preview`,
    fetcher,
    { keepPreviousData: true },
  );
  const sets = preview?.sets ?? [];
  const hasSeveralSets = sets.length > 1;
  const requiresBuyerConsent = !!preview?.requiresBuyerConsent;
  const chosen = hasSeveralSets && !setNumbers.length ? null : preview;

  const prepaidRefundFormSchema = usePrepaidRefundFormSchema({
    hasSeveralSets,
    requiresBuyerConsent,
  });
  const {
    control,
    formState: { errors, isSubmitted },
    handleSubmit,
    register,
    setValue,
  } = useForm<PrepaidRefundFormInput, unknown, PrepaidRefundFormOutput>({
    defaultValues: {
      buyerConsented: false,
      reason: "",
      reasonCode: "",
      setNumbers: [],
    },
    resolver: zodResolver(prepaidRefundFormSchema),
  });

  const [buyerConsented, reasonCode] = useWatch({
    control,
    name: ["buyerConsented", "reasonCode"],
  });

  const [failed, setFailed] = useState(false);

  const customer = userName || userEmail || "";

  const onSubmitHandler = async ({
    reason,
    reasonCode,
    setNumbers,
  }: PrepaidRefundFormOutput) => {
    if (!preview || previewError || isValidating || failed) return;

    setDialog({ confirmLoading: true });

    try {
      const refunds = await fetcher<OrderRefund[]>(refundsPath, {
        body: JSON.stringify({
          ...(requiresBuyerConsent && { buyerConsented: true }),
          reasonCode,
          ...(reason && { reason }),
          ...(setNumbers.length && { setNumbers: setNumbers.map(Number) }),
        } satisfies CreatePrepaidRefundDto),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      const confirmed = refunds.filter(({ status }) => status !== "pending");
      const refundedAmount = sumAmounts(
        confirmed.filter(({ channel }) => channel === "ecpay"),
      );
      const manualAmount = sumAmounts(
        confirmed.filter(({ channel }) => channel === "manual"),
      );
      const pending = refunds.filter(({ status }) => status === "pending");
      const unrefundedAmount = preview.amount - sumAmounts(refunds);

      if (refundedAmount > 0)
        enqueueSnackbar(
          tPrepaid("purchases.refund.success", {
            amount: formatMoney(refundedAmount, preview.currency),
            customer,
          }),
          { variant: "success" },
        );
      if (manualAmount > 0)
        enqueueSnackbar(
          tPrepaid("purchases.refund.manualRequired", {
            amount: formatMoney(manualAmount, preview.currency),
            customer,
          }),
          { persist: true, variant: "warning" },
        );
      if (pending.length)
        enqueueSnackbar(
          tPrepaid(
            pending.some(({ channel }) => channel === "manual")
              ? "purchases.refund.pendingManual"
              : "purchases.refund.pending",
            { customer },
          ),
          { persist: true, variant: "warning" },
        );
      if (unrefundedAmount > 0)
        enqueueSnackbar(
          tPrepaid("purchases.refund.unrefunded", {
            amount: formatMoney(unrefundedAmount, preview.currency),
          }),
          { persist: true, variant: "warning" },
        );

      const failedInvoices = refunds.filter(
        ({ invoiceAction }) => invoiceAction === "failed",
      );
      const failedInvoice =
        failedInvoices.find(({ invoiceRetryAt }) => !invoiceRetryAt) ??
        failedInvoices[0];
      if (failedInvoice)
        notifyInvoiceFailure(confirmationNumber ?? "-", failedInvoice);

      closeDialog();
    } catch (error) {
      const isUnconfirmed = (error as FetchError).status === 503;

      enqueueSnackbar(getErrorMessage(error), {
        persist: isUnconfirmed,
        variant: isUnconfirmed ? "warning" : "error",
      });

      setFailed(true);

      if (isUnconfirmed) closeDialog();
      else mutatePreview();
    } finally {
      setDialog({ confirmLoading: false });
      mutate();
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id={PREPAID_REFUND_FORM_ID} onSubmit={onSubmit}>
      <DialogContentText>
        {tPrepaid.rich(
          hasSeveralSets
            ? "purchases.refund.confirmSets"
            : "purchases.refund.confirm",
          {
            bold: (chunks) => <strong>{chunks}</strong>,
            customer,
            name: localize(planName, locale),
          },
        )}
      </DialogContentText>
      {!!previewError && (
        <Alert severity="error">
          {tPrepaid("purchases.refund.previewFailed", {
            reason: getErrorMessage(previewError),
          })}
        </Alert>
      )}
      {failed && (
        <Alert severity="warning">
          {tPrepaid("purchases.refund.retryBlocked")}
        </Alert>
      )}
      {hasSeveralSets && (
        <CheckboxesGroup
          disabled={confirmLoading}
          error={!!errors.setNumbers}
          helperText={errors.setNumbers?.message}
          label={tPrepaid("purchases.refund.sets")}
          onChange={(_, value) => {
            setSetNumbers(value);
            setValue("setNumbers", value, { shouldValidate: isSubmitted });
          }}
          options={sets.map(({ amount, quantity, setNumber }) => ({
            children: null,
            disabled: !quantity,
            label: quantity
              ? tPrepaid("purchases.refund.setOption", {
                  amount: formatMoney(amount, preview?.currency),
                  count: quantity,
                  number: setNumber,
                })
              : tPrepaid("purchases.refund.setUnavailable", {
                  number: setNumber,
                }),
            value: String(setNumber),
          }))}
          required
          value={setNumbers}
        />
      )}
      {!!chosen?.manualAmount && (
        <Alert severity="warning">
          {tPrepaid("purchases.refund.manualAmount", {
            amount: formatMoney(chosen.manualAmount, chosen.currency),
          })}
        </Alert>
      )}
      {!!chosen?.reservedQuantity && (
        <Alert severity="info">
          {tPrepaid("purchases.refund.reserved", {
            count: chosen.reservedQuantity,
          })}
        </Alert>
      )}
      {!!chosen?.voidedGiftQuantity && (
        <Alert severity="info">
          {tPrepaid("purchases.refund.voidedGift", {
            count: chosen.voidedGiftQuantity,
          })}
        </Alert>
      )}
      <TextField
        disabled={confirmLoading}
        error={!!errors.reasonCode}
        helperText={errors.reasonCode?.message}
        label={tOrders("actions.refund.reasonCode")}
        required
        select
        size="small"
        value={reasonCode}
        {...register("reasonCode")}
      >
        {staffRefundReasonCodeValues.map((code) => (
          <MenuItem key={code} value={code}>
            {tOrders(`detail.refunds.reasonCode.${code}`)}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        disabled={confirmLoading}
        error={!!errors.reason}
        helperText={errors.reason?.message}
        label={tOrders("actions.refund.reason")}
        required={reasonCode === "other"}
        size="small"
        slotProps={{ htmlInput: { maxLength: 50 } }}
        {...register("reason")}
      />
      {requiresBuyerConsent && (
        <BuyerConsentField
          checked={buyerConsented}
          disabled={confirmLoading}
          errorMessage={errors.buyerConsented?.message}
          inputRef={register("buyerConsented").ref}
          label={tOrders("actions.refund.buyerConsented")}
          onChange={(checked) =>
            setValue("buyerConsented", checked, {
              shouldValidate: isSubmitted,
            })
          }
        />
      )}
      <Divider />
      <TotalStack direction="row">
        <StyledTypography variant="subtitle1">
          {chosen?.quantity
            ? tPrepaid("purchases.refund.amountWithQuantity", {
                count: chosen.quantity,
              })
            : tOrders("actions.refund.amount")}
        </StyledTypography>
        <StyledTypography color="error" variant="h6">
          {formatMoney(chosen?.amount ?? 0, preview?.currency)}
        </StyledTypography>
      </TotalStack>
    </FormBox>
  );
};

export default PrepaidRefundDialog;
