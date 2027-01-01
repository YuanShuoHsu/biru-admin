import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";

import type { OrderRefund } from "@/types/orders";

export const useNotifyInvoiceFailure = () => {
  const tOrders = useTranslations("orders");

  return (
    orderNumber: string,
    { invoiceAction, invoiceError, invoiceRetryAt }: OrderRefund,
  ) => {
    if (invoiceAction !== "failed") return;

    if (invoiceRetryAt) {
      enqueueSnackbar(
        tOrders("actions.refund.invoiceRetrying", { orderNumber }),
        { variant: "info" },
      );

      return;
    }

    enqueueSnackbar(
      invoiceError
        ? tOrders("actions.refund.invoiceFailedWithReason", {
            orderNumber,
            reason: invoiceError,
          })
        : tOrders("actions.refund.invoiceFailed", { orderNumber }),
      { persist: true, variant: "warning" },
    );
  };
};
