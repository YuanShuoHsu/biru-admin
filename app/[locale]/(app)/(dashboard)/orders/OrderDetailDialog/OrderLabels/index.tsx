"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useState } from "react";

import PrintJobChip from "@/components/PrintJobChip";

import { Button, Chip, Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import type { OrderLabels as OrderLabelsResponse } from "@/types/orders";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

type OrderLabel = OrderLabelsResponse["labels"][number];

const LabelStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(1),
  justifyContent: "space-between",
}));

const StatusStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  flexShrink: 0,
  gap: theme.spacing(1),
}));

const ReprintAllButton = styled(Button)({
  alignSelf: "flex-start",
});

const ALL = "all";

const keyOf = ({ orderItemId, part, unit }: OrderLabel) =>
  `${orderItemId}:${part}:${unit}`;

interface OrderLabelsProps {
  labelsUrl: string;
  mutate: () => Promise<unknown>;
  orderLabels: OrderLabelsResponse;
}

const OrderLabels = ({
  labelsUrl,
  mutate,
  orderLabels: { labels, online },
}: OrderLabelsProps) => {
  const [printing, setPrinting] = useState<string | null>(null);

  const tCommon = useTranslations("common");
  const tOrders = useTranslations("orders");

  const handleReprint = async (label?: OrderLabel) => {
    setPrinting(label ? keyOf(label) : ALL);

    try {
      await fetcher(`${labelsUrl}/print`, {
        body: JSON.stringify(
          label
            ? {
                labels: [
                  {
                    orderItemId: label.orderItemId,
                    part: label.part,
                    unit: label.unit,
                  },
                ],
              }
            : {},
        ),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });
      enqueueSnackbar(tOrders("detail.labels.success"), { variant: "success" });
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    } finally {
      await mutate();
      setPrinting(null);
    }
  };

  return (
    <>
      {labels.map((label) => (
        <LabelStack direction="row" key={keyOf(label)}>
          <Stack>
            <Typography variant="body2">
              {label.index}/{label.count} {label.name}
            </Typography>
            {label.details.length > 0 && (
              <Typography color="textSecondary" variant="caption">
                {label.details.join(tCommon("delimiter"))}
              </Typography>
            )}
          </Stack>
          <StatusStack direction="row">
            {label.status ? (
              <PrintJobChip printJob={{ status: label.status }} />
            ) : (
              <Chip
                label={tOrders("detail.labels.notPrinted")}
                size="small"
                variant="outlined"
              />
            )}
            <Button
              disabled={!online || !!printing}
              loading={printing === keyOf(label)}
              onClick={() => handleReprint(label)}
              size="small"
            >
              {tOrders("detail.labels.reprint")}
            </Button>
          </StatusStack>
        </LabelStack>
      ))}
      {labels.length > 1 && (
        <ReprintAllButton
          disabled={!online || !!printing}
          loading={printing === ALL}
          onClick={() => handleReprint()}
          size="small"
          variant="outlined"
        >
          {tOrders("detail.labels.reprintAll")}
        </ReprintAllButton>
      )}
      {!online && (
        <Typography color="error" variant="caption">
          {tOrders("labelPrinter.offline")}
        </Typography>
      )}
    </>
  );
};

export default OrderLabels;
