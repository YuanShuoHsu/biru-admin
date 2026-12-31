"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useState } from "react";
import { useSWRConfig } from "swr";

import { Button } from "@mui/material";
import { styled } from "@mui/material/styles";

import type { OrderRefund } from "@/types/orders";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

const RetryButton = styled(Button)({
  alignSelf: "flex-start",
});

interface RetryRefundInvoiceButtonProps {
  mutate: () => Promise<unknown>;
  orderId: string;
  organizationSlug: string;
  refundId: string;
}

const RetryRefundInvoiceButton = ({
  mutate,
  orderId,
  organizationSlug,
  refundId,
}: RetryRefundInvoiceButtonProps) => {
  const { mutate: mutateKey } = useSWRConfig();

  const tOrders = useTranslations("orders");

  const [retrying, setRetrying] = useState(false);

  const handleRetry = async () => {
    setRetrying(true);

    try {
      const { invoiceError } = await fetcher<OrderRefund>(
        `/api/organizations/${organizationSlug}/orders/${orderId}/refunds/${refundId}/invoice/retry`,
        { method: "POST" },
      );

      enqueueSnackbar(
        tOrders(
          `detail.refunds.retryInvoice.${invoiceError ? "failed" : "success"}`,
        ),
        { variant: invoiceError ? "warning" : "success" },
      );
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    } finally {
      await mutate();
      void mutateKey(`/api/organizations/${organizationSlug}/ecpay/attention`);
      setRetrying(false);
    }
  };

  return (
    <RetryButton
      loading={retrying}
      onClick={handleRetry}
      size="small"
      variant="outlined"
    >
      {tOrders("detail.refunds.retryInvoice.label")}
    </RetryButton>
  );
};

export default RetryRefundInvoiceButton;
