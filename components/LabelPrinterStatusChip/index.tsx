"use client";

import { useFormatter, useTranslations } from "next-intl";
import useSWR from "swr";

import {
  PRINTER_PROBLEM_COLORS,
  PRINTER_STATUS_REFRESH_MS,
} from "@/constants/orders";

import { LabelOff } from "@mui/icons-material";
import { Chip, Tooltip } from "@mui/material";

import type { LabelPrinterStatus } from "@/types/organizations";

interface LabelPrinterStatusChipProps {
  organizationSlug: string;
}

const LabelPrinterStatusChip = ({
  organizationSlug,
}: LabelPrinterStatusChipProps) => {
  const format = useFormatter();
  const tOrders = useTranslations("orders");

  const { data: status } = useSWR<LabelPrinterStatus>(
    organizationSlug
      ? `/api/organizations/${organizationSlug}/label-printer/status`
      : null,
    { refreshInterval: PRINTER_STATUS_REFRESH_MS },
  );

  if (!status?.configured || (status.online && !status.problem)) return null;

  if (status.online && status.problem)
    return (
      <Chip
        color={PRINTER_PROBLEM_COLORS[status.problem]}
        icon={<LabelOff />}
        label={tOrders(`labelPrinter.problem.${status.problem}`)}
        variant="outlined"
      />
    );

  return (
    <Tooltip
      title={tOrders("labelPrinter.tooltip", {
        lastSeenAt: status.lastSeenAt
          ? format.dateTime(new Date(status.lastSeenAt), "short")
          : tOrders("labelPrinter.neverSeen"),
      })}
    >
      <Chip
        color="error"
        icon={<LabelOff />}
        label={tOrders("labelPrinter.offline")}
        variant="outlined"
      />
    </Tooltip>
  );
};

export default LabelPrinterStatusChip;
