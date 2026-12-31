"use client";

import { useFormatter, useTranslations } from "next-intl";
import useSWR from "swr";

import UnmatchedPayment from "./UnmatchedPayment";

import { ErrorOutlined, ReportProblemOutlined } from "@mui/icons-material";
import {
  Badge,
  Divider,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { EcpayAttentionItem } from "@/types/ecpay";

const REFRESH_INTERVAL_MS = 60_000;

const ListStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
}));

const ItemStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(0.25),
}));

interface EcpayAttentionButtonProps {
  canConfirmRefund: boolean;
  organizationSlug: string;
}

const EcpayAttentionButton = ({
  canConfirmRefund,
  organizationSlug,
}: EcpayAttentionButtonProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();
  const tCommon = useTranslations("common");
  const tOrders = useTranslations("orders");

  const {
    data: items = [],
    error,
    isValidating,
    mutate,
  } = useSWR<EcpayAttentionItem[]>(
    organizationSlug
      ? `/api/organizations/${organizationSlug}/ecpay/attention`
      : null,
    { refreshInterval: REFRESH_INTERVAL_MS },
  );

  if (error && !items.length)
    return (
      <Tooltip
        title={`${tOrders("attention.tooltip")}${tCommon("colon")}${tCommon("error.title")}`}
      >
        <IconButton
          color="error"
          loading={isValidating}
          onClick={() => mutate()}
          size="small"
        >
          <ErrorOutlined fontSize="small" />
        </IconButton>
      </Tooltip>
    );

  if (!items.length) return null;

  const handleClick = () =>
    setDialog({
      content: (
        <ListStack divider={<Divider />}>
          {items.map(
            ({
              confirmationNumber,
              detail,
              occurredAt,
              orderNumber,
              type,
              unmatchedPayment,
            }) => (
              <ItemStack
                key={`${type}-${unmatchedPayment?.merchantTradeNo ?? confirmationNumber}-${occurredAt}`}
              >
                <Typography variant="subtitle2">
                  {tOrders(`attention.type.${type}`)}
                </Typography>
                <Typography color="textSecondary" variant="body2">
                  {tOrders("attention.orderLabel", {
                    orderNumber: confirmationNumber || orderNumber || "-",
                  })}
                  {tCommon("delimiter")}
                  {format.dateTime(new Date(occurredAt), "short")}
                </Typography>
                {!!detail && (
                  <Typography color="error" variant="caption">
                    {detail}
                  </Typography>
                )}
                {type === "invoiceSettlementFailed" && (
                  <Typography color="textSecondary" variant="caption">
                    {tOrders("attention.invoiceSettlementGuide")}
                  </Typography>
                )}
                {!!unmatchedPayment && (
                  <UnmatchedPayment
                    canConfirmRefund={canConfirmRefund}
                    mutate={mutate}
                    orderNumber={confirmationNumber || orderNumber}
                    organizationSlug={organizationSlug}
                    payment={unmatchedPayment}
                  />
                )}
              </ItemStack>
            ),
          )}
        </ListStack>
      ),
      open: true,
      showConfirm: false,
      title: tOrders("attention.title"),
    });

  return (
    <Tooltip title={tOrders("attention.tooltip")}>
      <IconButton color="warning" onClick={handleClick} size="small">
        <Badge badgeContent={items.length} color="error">
          <ReportProblemOutlined fontSize="small" />
        </Badge>
      </IconButton>
    </Tooltip>
  );
};

export default EcpayAttentionButton;
