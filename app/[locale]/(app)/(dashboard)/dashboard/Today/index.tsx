"use client";

import { useFormatter, useTranslations } from "next-intl";

import ChartCard from "../ChartCard";

import { ATTENDANCE_PENDING_PATH } from "@/constants/attendance";

import { useFormatMoney } from "@/hooks/useFormatMoney";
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

interface TodayProps {
  activeOrders?: ActiveOrderCounts;
  currency?: string;
  loading?: boolean;
  lowStockCount?: number;
  orderCount?: number;
  organizationSlug?: string;
  pendingRequestCount?: number;
  revenue?: number;
}

const Today = ({
  activeOrders,
  currency = "",
  loading = false,
  lowStockCount = 0,
  orderCount = 0,
  organizationSlug,
  pendingRequestCount,
  revenue = 0,
}: TodayProps) => {
  const format = useFormatter();
  const formatMoney = useFormatMoney();

  const tCommon = useTranslations("common");
  const tDashboard = useTranslations("dashboard");
  const tOrders = useTranslations("orders");

  const navItem = useRoutes();

  const cards = [
    {
      caption: tOrders("kitchen.orderCount", { count: orderCount }),
      href: getHref("/dashboard", {
        organization: organizationSlug,
        range: "today",
      }),
      title: tDashboard("today.revenue"),
      value: formatMoney(revenue, currency),
    },
    {
      caption: ACTIVE_ORDER_STATUSES.map(
        (status) =>
          `${tOrders(`status.${status}`)} ${format.number(activeOrders?.[status] ?? 0)}`,
      ).join(tCommon("delimiter")),
      href: navItem("/orders/board").to,
      title: tDashboard("today.activeOrders"),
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
            caption: tDashboard("today.current"),
            href: navItem(ATTENDANCE_PENDING_PATH).to,
            title: tDashboard("today.pendingRequests"),
            value: format.number(pendingRequestCount),
          },
        ]),
    {
      caption: tDashboard("today.current"),
      href: getHref("/inventory/ingredients", {
        lowStock: "true",
        organization: organizationSlug,
      }),
      title: tDashboard("today.lowStock"),
      value: format.number(lowStockCount),
    },
  ];

  return (
    <Grid container spacing={2}>
      {cards.map(({ caption, href, title, value }) => (
        <Grid key={title} size={{ xs: 6, md: "grow" }}>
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
  );
};

export default Today;
