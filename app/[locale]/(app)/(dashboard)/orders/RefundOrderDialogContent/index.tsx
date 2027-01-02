"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { type BaseSyntheticEvent, useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import useSWR from "swr";

import {
  getSelectedQuantities,
  type RefundOrderFormInput,
  type RefundOrderFormOutput,
  useRefundOrderFormSchema,
} from "./definitions";

import BuyerConsentField from "@/components/BuyerConsentField";
import ChoiceLines from "@/components/ChoiceLines";
import FormBox from "@/components/FormBox";

import { zodResolver } from "@hookform/resolvers/zod";

import {
  Alert,
  Divider,
  FormControl,
  FormHelperText,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { staffRefundReasonCodeValues } from "@/types/api";
import type {
  AdminOrderResponse,
  CreateOrderRefundDto,
  OrderRefund,
  OrderRefundPreview,
  PreviewOrderRefundDto,
} from "@/types/orders";

import { getErrorMessage } from "@/utils/errors";
import { type FetchError, fetcher, sendRequest } from "@/utils/fetcher";
import { getRefundedQuantities } from "@/utils/refunds";

import { useFormatMoney } from "@/hooks/useFormatMoney";
import { useNotifyInvoiceFailure } from "@/hooks/useNotifyInvoiceFailure";
import { useOrderItemChoiceLines } from "@/hooks/useOrderItemChoiceLines";
import { useOrderItemName } from "@/hooks/useOrderItemName";

const ItemsFormControl = styled(FormControl)(({ theme }) => ({
  gap: theme.spacing(2),
}));

const ItemRowStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(1),
  justifyContent: "space-between",
}));

const StyledTextField = styled(TextField)({
  minWidth: 88,
});

const SummaryRowStack = styled(Stack)({
  justifyContent: "space-between",
});

const TotalStack = styled(Stack)({
  alignItems: "center",
  justifyContent: "space-between",
});

const StyledTypography = styled(Typography)({
  fontWeight: "bold",
});

export const REFUND_ORDER_FORM_ID = "refund-order-form";

interface RefundOrderDialogContentProps {
  mutate: () => void;
  order: AdminOrderResponse;
  organizationSlug: string;
}

const RefundOrderDialogContent = ({
  mutate,
  order,
  organizationSlug,
}: RefundOrderDialogContentProps) => {
  const { closeDialog, confirmLoading, setDialog } = useDialogStore(
    (state) => state,
  );

  const formatMoney = useFormatMoney();
  const notifyInvoiceFailure = useNotifyInvoiceFailure();

  const tCommon = useTranslations("common");
  const tOrders = useTranslations("orders");

  const getOrderItemChoiceLines = useOrderItemChoiceLines();
  const getOrderItemName = useOrderItemName();

  const refundsKey = `/api/organizations/${organizationSlug}/orders/${order.id}/refunds`;

  const {
    data: refunds,
    error,
    isLoading,
    mutate: mutateRefunds,
  } = useSWR<OrderRefund[]>(refundsKey, fetcher);

  const refundedQuantities = useMemo(
    () => getRefundedQuantities(refunds),
    [refunds],
  );

  const remaining = useMemo(
    () =>
      new Map(
        order.items.map((item) => [
          item.id,
          item.orderQuantity - (refundedQuantities.get(item.id) ?? 0),
        ]),
      ),
    [order.items, refundedQuantities],
  );

  const requiresBuyerConsent = !!order.invoice;

  const refundOrderFormSchema = useRefundOrderFormSchema({
    remaining,
    requiresBuyerConsent,
  });

  const {
    control,
    formState: { errors, isSubmitted },
    handleSubmit,
    register,
    setValue,
  } = useForm<RefundOrderFormInput, unknown, RefundOrderFormOutput>({
    defaultValues: {
      buyerConsented: false,
      quantities: {},
      reason: "",
      reasonCode: "",
    },
    resolver: zodResolver(refundOrderFormSchema),
  });

  const [buyerConsented, quantities, reasonCode] = useWatch({
    control,
    name: ["buyerConsented", "quantities", "reasonCode"],
  });

  const [failed, setFailed] = useState(false);

  const selected = getSelectedQuantities(quantities, remaining);

  const items = [...selected]
    .filter(([, quantity]) => quantity > 0)
    .map(([orderItemId, quantity]) => ({ orderItemId, quantity }));

  const { data: preview, error: previewError } = useSWR<OrderRefundPreview>(
    items.length ? [`${refundsKey}/preview`, items] : null,
    ([url, body]: [string, PreviewOrderRefundDto["items"]]) =>
      sendRequest<OrderRefundPreview, PreviewOrderRefundDto>()(url, {
        arg: { items: body },
      }),
  );

  const isEcpayRefund = order.refundChannel === "ecpay";
  const isCashRefund = order.paymentMethod === "Cash";
  const currency = order.items[0]?.priceCurrency;

  const onSubmitHandler = async ({
    reason,
    reasonCode,
  }: RefundOrderFormOutput) => {
    if (!preview || isLoading || !!error || failed) return;

    setDialog({ confirmLoading: true });

    try {
      const created = await fetcher<OrderRefund>(refundsKey, {
        body: JSON.stringify({
          ...(preview.isFull ? {} : { items }),
          ...(requiresBuyerConsent && { buyerConsented: true }),
          reasonCode,
          ...(reason ? { reason } : {}),
        } satisfies CreateOrderRefundDto),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      enqueueSnackbar(
        tOrders(
          isCashRefund
            ? "actions.refund.cashSuccess"
            : "actions.refund.success",
          {
            amount: formatMoney(Number(created.amount), currency),
            orderNumber: order.orderNumber,
          },
        ),
        { variant: "success" },
      );

      notifyInvoiceFailure(order.orderNumber, created);

      closeDialog();
    } catch (submitError) {
      const isUnconfirmed = (submitError as FetchError).status === 503;

      enqueueSnackbar(getErrorMessage(submitError), {
        persist: isUnconfirmed,
        variant: isUnconfirmed ? "warning" : "error",
      });

      setFailed(true);

      if (isUnconfirmed) closeDialog();
    } finally {
      setDialog({ confirmLoading: false });
      await mutateRefunds();
      mutate();
    }
  };

  const onSubmit = (event: BaseSyntheticEvent) =>
    handleSubmit(onSubmitHandler)(event);

  return (
    <FormBox id={REFUND_ORDER_FORM_ID} onSubmit={onSubmit}>
      {!!error && (
        <Alert severity="error">{tOrders("actions.refund.loadFailed")}</Alert>
      )}
      {!!previewError && (
        <Alert severity="error">
          {tOrders("actions.refund.previewFailedWithReason", {
            reason: getErrorMessage(previewError),
          })}
        </Alert>
      )}
      {failed && (
        <Alert severity="warning">
          {tOrders("actions.refund.retryBlocked")}
        </Alert>
      )}
      {isCashRefund && !!preview && (
        <Alert severity="warning">
          {tOrders("actions.refund.cash", {
            amount: formatMoney(preview.amount, currency),
          })}
        </Alert>
      )}
      {!isEcpayRefund && !isCashRefund && (
        <Alert severity="warning">
          {tOrders("actions.refund.manualChannel")}
        </Alert>
      )}
      {preview?.isFull && order.invoice?.status === "issued" && (
        <Alert severity="info">{tOrders("actions.refund.invoiceHint")}</Alert>
      )}
      <ItemsFormControl error={!!errors.quantities?.root}>
        <Typography variant="body2">
          {tOrders("actions.refund.itemsLabel")}
        </Typography>
        {order.items.map((item) => {
          const itemRemaining = remaining.get(item.id) ?? 0;

          return (
            <ItemRowStack direction="row" key={item.id}>
              <Stack>
                <Typography
                  color={itemRemaining ? "textPrimary" : "textDisabled"}
                  variant="body2"
                >
                  {item.menuItemName} {tCommon("multiply")} {itemRemaining}
                </Typography>
                <Typography
                  color={itemRemaining ? "textSecondary" : "textDisabled"}
                  variant="caption"
                >
                  <ChoiceLines lines={getOrderItemChoiceLines(item)} />
                </Typography>
              </Stack>
              <StyledTextField
                disabled={!itemRemaining || confirmLoading}
                onChange={({ target }) => {
                  setFailed(false);
                  setValue(
                    "quantities",
                    Object.fromEntries(
                      new Map(selected).set(item.id, Number(target.value)),
                    ),
                    { shouldValidate: isSubmitted },
                  );
                }}
                select
                size="small"
                slotProps={{
                  htmlInput: { "aria-label": getOrderItemName(item) },
                }}
                value={Math.min(selected.get(item.id) ?? 0, itemRemaining)}
              >
                {Array.from({ length: itemRemaining + 1 }, (_, index) => (
                  <MenuItem key={index} value={index}>
                    {index}
                  </MenuItem>
                ))}
              </StyledTextField>
            </ItemRowStack>
          );
        })}
        {errors.quantities?.root && (
          <FormHelperText>{errors.quantities.root.message}</FormHelperText>
        )}
      </ItemsFormControl>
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
      {!!preview?.allocatedDiscount && (
        <SummaryRowStack direction="row">
          <Typography variant="body2">
            {tOrders("actions.refund.allocatedDiscount")}
          </Typography>
          <Typography variant="body2">
            -{formatMoney(preview.allocatedDiscount, currency)}
          </Typography>
        </SummaryRowStack>
      )}
      <TotalStack direction="row">
        <StyledTypography variant="subtitle1">
          {tOrders("actions.refund.amount")}
        </StyledTypography>
        <StyledTypography color="error" variant="h6">
          {formatMoney(preview?.amount ?? 0, currency)}
        </StyledTypography>
      </TotalStack>
    </FormBox>
  );
};

export default RefundOrderDialogContent;
