"use client";

import { useTranslations } from "next-intl";

import { Chip, type ChipProps } from "@mui/material";

import type {
  InventoryTransferDirection,
  InventoryTransferStatus,
} from "@/types/inventory";

const COLORS: Record<
  InventoryTransferDirection,
  Record<InventoryTransferStatus, ChipProps["color"]>
> = {
  in: { cancelled: "default", inTransit: "warning", received: "success" },
  out: { cancelled: "default", inTransit: "info", received: "success" },
};

interface TransferStatusChipProps {
  direction: InventoryTransferDirection;
  status: InventoryTransferStatus;
}

const TransferStatusChip = ({ direction, status }: TransferStatusChipProps) => {
  const tInventory = useTranslations("inventory");

  return (
    <Chip
      color={COLORS[direction][status]}
      label={tInventory(`transfers.status.options.${status}`)}
      size="small"
    />
  );
};

export default TransferStatusChip;
