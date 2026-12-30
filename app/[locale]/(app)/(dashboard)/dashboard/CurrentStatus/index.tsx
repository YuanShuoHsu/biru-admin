"use client";

import { useFormatter, useTranslations } from "next-intl";

import ChartCard from "../ChartCard";

import { ATTENDANCE_PENDING_PATH } from "@/constants/attendance";

import { useRoutes } from "@/hooks/useRoutes";

import { Grid, Typography } from "@mui/material";

import { getHref } from "@/utils/href";

const ACTIVE_ORDER_STATUSES = [
  "OrderPaymentDue",
  "OrderProcessing",
  "OrderPickupAvailable",
] as const;

export type ActiveOrderCounts = Record<
  (typeof ACTIVE_ORDER_STATUSES)[number],
  number
>;

interface CurrentStatusProps {
  activeOrders?: ActiveOrderCounts;
  loading?: boolean;
  lowStockCount?: number;
  organizationSlug?: string;
  pendingRequestCount?: number;
}

const CurrentStatus = ({
  activeOrders,
  loading = false,
  lowStockCount = 0,
  organizationSlug,
  pendingRequestCount,
}: CurrentStatusProps) => {
  const format = useFormatter();

  const tCommon = useTranslations("common");
  const tDashboard = useTranslations("dashboard");
  const tOrders = useTranslations("orders");

  const navItem = useRoutes();

  const cards = [
    {
      caption: ACTIVE_ORDER_STATUSES.map(
        (status) =>
          `${tOrders(`status.${status}`)} ${format.number(activeOrders?.[status] ?? 0)}`,
      ).join(tCommon("delimiter")),
      href: navItem("/orders/board").to,
      title: tDashboard("currentStatus.activeOrders"),
      value: format.number(
        ACTIVE_ORDER_STATUSES.reduce(
          (total, status) => total + (activeOrders?.[status] ?? 0),
          0,
        ),
      ),
    },
    ...(pendingRequestCount === undefined
      ? []
      : [
          {
            href: navItem(ATTENDANCE_PENDING_PATH).to,
            title: tDashboard("currentStatus.pendingRequests"),
            value: format.number(pendingRequestCount),
          },
        ]),
    {
      href: getHref("/inventory/ingredients", {
        lowStock: "true",
        organization: organizationSlug,
      }),
      title: tDashboard("currentStatus.lowStock"),
      value: format.number(lowStockCount),
    },
  ];

  return (
    <>
      <Typography component="h2" variant="h6">
        {tDashboard("currentStatus.label")}
      </Typography>
      <Grid container spacing={2}>
        {cards.map(({ caption, href, title, value }, index) => (
          <Grid key={title} size={{ xs: index ? "grow" : 12, md: "grow" }}>
            <ChartCard
              href={href}
              loading={loading}
              period={caption}
              title={title}
              value={
                <Typography component="p" variant="h4">
                  {value}
                </Typography>
              }
            />
          </Grid>
        ))}
      </Grid>
    </>
  );
};

export default CurrentStatus;
