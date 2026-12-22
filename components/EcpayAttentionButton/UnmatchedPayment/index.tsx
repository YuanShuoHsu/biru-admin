"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";

import { Alert, Button, Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import { useFormatMoney } from "@/hooks/useFormatMoney";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { EcpayUnmatchedPayment } from "@/types/ecpay";

import { fetcher } from "@/utils/fetcher";

const DetailStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
  marginTop: theme.spacing(0.5),
}));

const ConfirmButton = styled(Button)({
  alignSelf: "flex-start",
});

const isManualPlatform = (
  paymentMethod: EcpayUnmatchedPayment["paymentMethod"],
) =>
  paymentMethod === "iPASS" ||
  paymentMethod === "Jkopay" ||
  paymentMethod === "TWQR" ||
  paymentMethod === "WeiXin";

interface UnmatchedPaymentProps {
  canConfirmRefund: boolean;
  mutate: () => void;
  orderNumber: string | null;
  organizationSlug: string;
  payment: EcpayUnmatchedPayment;
}

const UnmatchedPayment = ({
  canConfirmRefund,
  mutate,
  orderNumber,
  organizationSlug,
  payment: {
    amount,
    currency,
    merchantTradeNo,
    paymentMethod,
    recognizedTradeNo,
    refundReason,
    refundStatus,
    tradeNo,
  },
}: UnmatchedPaymentProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const formatMoney = useFormatMoney();

  const tCommon = useTranslations("common");
  const tOrder = useTranslations("order");
  const tOrders = useTranslations("orders");

  const refundAmount = amount ? formatMoney(Number(amount), currency) : "-";
  const awaitingOwner = refundStatus === "manual" || refundStatus === "failed";

  const rows = [
    [tOrders("attention.unmatchedPayment.amount"), refundAmount],
    [tOrders("attention.unmatchedPayment.tradeNo"), tradeNo || "-"],
    [tOrders("attention.unmatchedPayment.merchantTradeNo"), merchantTradeNo],
    [
      tOrders("attention.unmatchedPayment.paymentMethod"),
      tOrder(`checkout.payment.${paymentMethod}`),
    ],
    ...(refundReason
      ? [
          [
            tOrders("attention.unmatchedPayment.reason.label"),
            tOrders(
              `attention.unmatchedPayment.reason.options.${refundReason}`,
            ),
          ],
        ]
      : []),
    ...(recognizedTradeNo
      ? [
          [
            tOrders("attention.unmatchedPayment.recognized"),
            tOrders("attention.unmatchedPayment.recognizedValue", {
              tradeNo: recognizedTradeNo,
            }),
          ],
        ]
      : []),
  ];

  const handleConfirmRefund = () =>
    setDialog({
      confirmText: tOrders("attention.unmatchedPayment.confirm.label"),
      content: null,
      contentText: tOrders("attention.unmatchedPayment.confirm.content", {
        amount: refundAmount,
        tradeNo: tradeNo || "-",
      }),
      onConfirm: async () => {
        try {
          await fetcher(
            `/api/organizations/${organizationSlug}/ecpay/unmatched-payments/${merchantTradeNo}/refunded`,
            { method: "POST" },
          );

          enqueueSnackbar(
            tOrders("attention.unmatchedPayment.confirm.success", {
              orderNumber: orderNumber || "-",
            }),
            { variant: "success" },
          );
        } finally {
          mutate();
        }
      },
      showConfirm: true,
      title: tOrders("attention.unmatchedPayment.confirm.title"),
    });

  return (
    <DetailStack>
      <div>
        {rows.map(([label, value]) => (
          <Typography key={label} variant="body2">
            {label}
            {tCommon("colon")}
            {value}
          </Typography>
        ))}
      </div>
      <Alert severity={awaitingOwner ? "warning" : "info"}>
        {refundStatus === "manual" && isManualPlatform(paymentMethod)
          ? tOrders("attention.unmatchedPayment.guide.manual", {
              platform: tOrders(
                `attention.unmatchedPayment.platform.${paymentMethod}`,
              ),
            })
          : tOrders(
              `attention.unmatchedPayment.guide.${awaitingOwner ? "failed" : "pending"}`,
            )}
      </Alert>
      {awaitingOwner && canConfirmRefund && (
        <ConfirmButton
          onClick={handleConfirmRefund}
          size="small"
          variant="outlined"
        >
          {tOrders("attention.unmatchedPayment.confirm.label")}
        </ConfirmButton>
      )}
    </DetailStack>
  );
};

export default UnmatchedPayment;
