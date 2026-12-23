"use client";

import { useTranslations } from "next-intl";

import { useFormatMoney } from "@/hooks/useFormatMoney";

import { DialogContentText } from "@mui/material";

import type { AdminOrderResponse, OrderStatus } from "@/types/orders";

import { isCashDue } from "@/utils/orderPayments";

interface CashReceivedTextProps {
  orders: AdminOrderResponse[];
  toStatus: OrderStatus;
}

const CashReceivedText = ({ orders, toStatus }: CashReceivedTextProps) => {
  const formatMoney = useFormatMoney();

  const tOrders = useTranslations("orders");

  const cashDueOrders =
    toStatus === "OrderProcessing" ? orders.filter(isCashDue) : [];

  if (!cashDueOrders.length) return null;

  return (
    <DialogContentText>
      {tOrders.rich("actions.updateStatus.confirm.cashReceived", {
        amount: formatMoney(
          cashDueOrders.reduce((sum, { total }) => sum + Number(total), 0),
          cashDueOrders[0].items[0]?.priceCurrency,
        ),
        bold: (chunks) => <strong>{chunks}</strong>,
      })}
    </DialogContentText>
  );
};

export default CashReceivedText;
