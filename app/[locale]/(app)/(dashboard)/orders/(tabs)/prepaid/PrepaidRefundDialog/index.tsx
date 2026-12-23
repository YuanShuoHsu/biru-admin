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

import FormBox from "@/components/FormBox";

import { zodResolver } from "@hookform/resolvers/zod";

import { useFormatMoney } from "@/hooks/useFormatMoney";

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
  organizationSlug: string;
  purchase: PrepaidPurchase;
}

const PrepaidRefundDialog = ({
  mutate,
  organizationSlug,
  purchase: { orderId, planName, userEmail, userName },
}: PrepaidRefundDialogProps) => {
  const { closeDialog, confirmLoading, setDialog } = useDialogStore(
    (state) => state,
  );

  const formatMoney = useFormatMoney();

  const locale = useLocale();

  const tOrders = useTranslations("orders");
  const tPrepaid = useTranslations("prepaid");

  const refundsPath = `/api/organizations/${organizationSlug}/orders/${orderId}/prepaid-refunds`;

  const {
    data: preview,
    error: previewError,
    isValidating,
    mutate: mutatePreview,
  } = useSWR<PrepaidRefundPreview>(`${refundsPath}/preview`, fetcher);

  const prepaidRefundFormSchema = usePrepaidRefundFormSchema();
  const {
    control,
    formState: { errors },
    handleSubmit,
    register,
  } = useForm<PrepaidRefundFormInput, unknown, PrepaidRefundFormOutput>({
    defaultValues: { reason: "", reasonCode: "" },
    resolver: zodResolver(prepaidRefundFormSchema),
  });

  const reasonCode = useWatch({ control, name: "reasonCode" });

  const [failed, setFailed] = useState(false);

  const customer = userName || userEmail || "";

  const onSubmitHandler = async ({
    reason,
    reasonCode,
  }: PrepaidRefundFormOutput) => {
    if (!preview || previewError || isValidating || failed) return;

    setDialog({ confirmLoading: true });

    try {
      const refunds = await fetcher<OrderRefund[]>(refundsPath, {
        body: JSON.stringify({
          reasonCode,
          ...(reason && { reason }),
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
            amount: formatMoney(refundedAmount, null),
            customer,
          }),
          { variant: "success" },
        );
      if (manualAmount > 0)
        enqueueSnackbar(
          tPrepaid("purchases.refund.manualRequired", {
            amount: formatMoney(manualAmount, null),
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
            amount: formatMoney(unrefundedAmount, null),
          }),
          { persist: true, variant: "warning" },
        );

      const failedInvoice = refunds.find(
        ({ invoiceAction }) => invoiceAction === "failed",
      );
      if (failedInvoice)
        enqueueSnackbar(
          failedInvoice.invoiceError
            ? tOrders("actions.refund.invoiceFailedWithReason", {
                reason: failedInvoice.invoiceError,
              })
            : tOrders("actions.refund.invoiceFailed"),
          { persist: true, variant: "warning" },
        );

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
        {tPrepaid.rich("purchases.refund.confirm", {
          bold: (chunks) => <strong>{chunks}</strong>,
          customer,
          name: localize(planName, locale),
        })}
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
      {!!preview?.manualAmount && (
        <Alert severity="warning">
          {tPrepaid("purchases.refund.manualAmount", {
            amount: formatMoney(preview.manualAmount, null),
          })}
        </Alert>
      )}
      {!!preview?.reservedQuantity && (
        <Alert severity="info">
          {tPrepaid("purchases.refund.reserved", {
            count: preview.reservedQuantity,
          })}
        </Alert>
      )}
      {!!preview?.voidedGiftQuantity && (
        <Alert severity="info">
          {tPrepaid("purchases.refund.voidedGift", {
            count: preview.voidedGiftQuantity,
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
      <Divider />
      <TotalStack direction="row">
        <StyledTypography variant="subtitle1">
          {preview?.quantity
            ? tPrepaid("purchases.refund.amountWithQuantity", {
                count: preview.quantity,
              })
            : tOrders("actions.refund.amount")}
        </StyledTypography>
        <StyledTypography color="error" variant="h6">
          {formatMoney(preview?.amount ?? 0, null)}
        </StyledTypography>
      </TotalStack>
    </FormBox>
  );
};

export default PrepaidRefundDialog;
