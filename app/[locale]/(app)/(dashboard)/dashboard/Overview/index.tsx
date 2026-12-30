"use client";

import { useFormatter, useTranslations } from "next-intl";

import AreaGradient from "../AreaGradient";
import ChartCard from "../ChartCard";
import type { DashboardLinkPeriod, DashboardRange } from "../definitions";
import { StatValueStack, StyledSparkLineChart } from "../styled";
import { useDashboardCharts, useTrendLabels } from "../useDashboardCharts";

import { useFormatMoney } from "@/hooks/useFormatMoney";
import { useRoutes } from "@/hooks/useRoutes";

import { Chip, Grid, Typography } from "@mui/material";

import { getSalesReportHref, sumOf } from "@/utils/dashboard";

interface Trend {
  data: number[];
  percent: number;
}

interface OverviewProps {
  currency?: string;
  isAdmin?: boolean;
  linkPeriod?: DashboardLinkPeriod;
  loading?: boolean;
  range?: DashboardRange;
  stats?: {
    totalUsers: number | null;
    subscribedUsers: number | null;
    totalOrganizations: number;
    totalOrders: number;
    ordersTrend: Trend;
    revenueTrend: Trend | null;
    usersTrend: Trend | null;
    organizationsTrend: Trend;
  };
  trendStarts?: string[];
}

const EMPTY_TREND: Trend = { data: [], percent: 0 };

const Overview = ({
  currency = "",
  isAdmin = false,
  linkPeriod,
  loading = false,
  range,
  stats,
  trendStarts = [],
}: OverviewProps) => {
  const format = useFormatter();

  const formatMoney = useFormatMoney();

  const tDashboard = useTranslations("dashboard");
  const tOrders = useTranslations("orders");

  const navItem = useRoutes();

  const { getTrendColors, periodLabel, trendGroupBy } =
    useDashboardCharts(range);

  const trendLabels = useTrendLabels(trendStarts, range);

  const periodAdded = (trend: Trend) =>
    tDashboard("stats.periodAdded", {
      count: sumOf(trend.data),
      period: periodLabel ?? "",
    });

  const revenueTrend = loading ? EMPTY_TREND : stats?.revenueTrend;

  const statCards = [
    ...(revenueTrend
      ? [
          {
            formatValue: (value: number | null) =>
              formatMoney(value ?? 0, currency),
            fullWidth: true,
            label: periodLabel
              ? tDashboard("stats.periodRevenue", { period: periodLabel })
              : tDashboard("stats.revenue"),
            value: formatMoney(sumOf(revenueTrend.data), currency),
            href: getSalesReportHref(linkPeriod, trendGroupBy),
            trend: revenueTrend,
            period: tOrders("kitchen.orderCount", {
              count: sumOf(stats?.ordersTrend.data ?? []),
            }),
          },
        ]
      : []),
    {
      label: tDashboard("stats.totalOrders"),
      value: format.number(stats?.totalOrders ?? 0),
      href: navItem("/orders/list").to,
      trend: stats?.ordersTrend ?? EMPTY_TREND,
    },
    {
      label: tDashboard("stats.totalOrganizations"),
      value: format.number(stats?.totalOrganizations ?? 0),
      href: "/organizations",
      trend: stats?.organizationsTrend ?? EMPTY_TREND,
    },
    ...(isAdmin
      ? [
          {
            fullWidth: true,
            label: tDashboard("stats.totalUsers"),
            value: format.number(stats?.totalUsers ?? 0),
            href: navItem("/admins").to,
            trend: stats?.usersTrend ?? EMPTY_TREND,
            caption:
              stats?.totalUsers && stats.subscribedUsers !== null
                ? tDashboard("stats.subscribedUsers", {
                    count: format.number(stats.subscribedUsers),
                    percent: format.number(
                      stats.subscribedUsers / stats.totalUsers,
                      { maximumFractionDigits: 1, style: "percent" },
                    ),
                  })
                : undefined,
          },
        ]
      : []),
  ];

  return (
    <Grid container spacing={2}>
      {statCards.map(
        (
          {
            caption,
            formatValue,
            fullWidth,
            href,
            label,
            period,
            trend,
            value,
          },
          index,
        ) => {
          const { chipColor, trendColor } = getTrendColors(trend.percent);

          return (
            <Grid key={label} size={{ xs: fullWidth ? 12 : 6, md: "grow" }}>
              <ChartCard
                chartHeight={50}
                href={href}
                loading={loading}
                period={loading ? periodLabel : (period ?? periodAdded(trend))}
                title={label}
                value={
                  <>
                    <StatValueStack direction="row">
                      <Typography component="p" variant="h4">
                        {value}
                      </Typography>
                      <Chip
                        color={chipColor}
                        label={`${trend.percent > 0 ? "+" : ""}${trend.percent}%`}
                        size="small"
                      />
                    </StatValueStack>
                    {caption && (
                      <Typography color="textSecondary" variant="body2">
                        {caption}
                      </Typography>
                    )}
                  </>
                }
              >
                <StyledSparkLineChart
                  data={trend.data}
                  area
                  height={50}
                  showHighlight
                  showTooltip
                  color={trendColor}
                  gradientId={`area-gradient-${index}`}
                  valueFormatter={formatValue}
                  xAxis={{ data: trendLabels, scaleType: "band" }}
                >
                  <AreaGradient
                    color={trendColor}
                    id={`area-gradient-${index}`}
                  />
                </StyledSparkLineChart>
              </ChartCard>
            </Grid>
          );
        },
      )}
    </Grid>
  );
};

export default Overview;
