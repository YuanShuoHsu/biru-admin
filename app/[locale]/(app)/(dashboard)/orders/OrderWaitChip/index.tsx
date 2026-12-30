"use client";

import { useFormatter, useNow } from "next-intl";

import { Chip, type ChipProps } from "@mui/material";

import type { AdminOrderResponse, KitchenOrderResponse } from "@/types/orders";

import { getWaitColor, getWaitingSince } from "@/utils/orderWait";

interface OrderWaitChipProps {
  order: AdminOrderResponse | KitchenOrderResponse;
  size?: ChipProps["size"];
}

const OrderWaitChip = ({ order, size }: OrderWaitChipProps) => {
  const format = useFormatter();
  const now = useNow({ updateInterval: 30_000 });

  const waitingSince = getWaitingSince(order);

  return (
    <Chip
      color={getWaitColor(waitingSince, now) ?? "default"}
      label={format.relativeTime(waitingSince, { now, unit: "minute" })}
      size={size}
    />
  );
};

export default OrderWaitChip;
