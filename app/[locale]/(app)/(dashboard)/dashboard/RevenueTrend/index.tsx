"use client";

import { useTranslations } from "next-intl";

import AreaGradient from "../AreaGradient";
import ChartCard from "../ChartCard";
import type { DashboardLinkPeriod, DashboardRange } from "../definitions";
import { RevenueValueStack, StyledLineChart } from "../styled";
import { useDashboardCharts, useTrendLabels } from "../useDashboardCharts";

import { useFormatMoney } from "@/hooks/useFormatMoney";

import { Chip, Grid, Typography } from "@mui/material";

import type { OrderStatsResponse } from "@/types/orders";

import {
  blankUpcoming,
  getMoneyTrend,
  getSalesReportHref,
  sumOf,
} from "@/utils/dashboard";

interface RevenueTrendProps {
  currency?: string;
  elapsedBuckets?: number;
  linkPeriod?: DashboardLinkPeriod;
  loading?: boolean;
  orderStats?: OrderStatsResponse | null;
  range?: DashboardRange;
}

const RevenueTrend = ({
  currency = "",
  elapsedBuckets = 0,
  linkPeriod,
  loading = false,
  orderStats = null,
  range,
}: RevenueTrendProps) => {
  const formatMoney = useFormatMoney();

  const tDashboard = useTranslations("dashboard");

  const {
    chartColor,
    getTrendColors,
    moneyAxis,
    periodLabel,
    tickStep,
    trendGroupBy,
  } = useDashboardCharts(range);

  const orderBuckets = orderStats?.buckets ?? [];

  const trendLabels = useTrendLabels(
    orderBuckets.map(({ start }) => start),
    range,
  );

  const revenueTrend = loading
    ? { data: [], percent: 0 }
    : getMoneyTrend(orderStats, "revenue");

  if (!revenueTrend) return null;

  const { chipColor, trendColor } = getTrendColors(revenueTrend.percent);

  const periodOrderCount = sumOf(orderBuckets.map(({ orders }) => orders));

  const avgTotal = periodOrderCount
    ? Math.round(sumOf(revenueTrend.data) / periodOrderCount)
    : null;
  const avgValues = periodOrderCount
    ? orderBuckets.map(({ orders }, index) =>
        orders ? Math.round(revenueTrend.data[index] / orders) : null,
      )
    : [];

  return (
    <>
      <Typography component="h2" variant="h6">
        {tDashboard("revenueTrend")}
      </Typography>
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 6 }}>
          <ChartCard
            chartHeight={250}
            href={getSalesReportHref(linkPeriod, trendGroupBy)}
            linkHeaderOnly
            loading={loading}
            period={periodLabel}
            title={tDashboard("stats.revenue")}
            value={
              <RevenueValueStack direction="row">
                <Typography component="p" variant="h4">
                  {formatMoney(sumOf(revenueTrend.data), currency)}
                </Typography>
                <Chip
                  color={chipColor}
                  label={`${revenueTrend.percent > 0 ? "+" : ""}${revenueTrend.percent}%`}
                  size="small"
                />
              </RevenueValueStack>
            }
          >
            <StyledLineChart
              sx={{ minHeight: 250 }}
              hideLegend
              grid={{ horizontal: true }}
              margin={{ left: 0, bottom: 0 }}
              series={[
                {
                  area: true,
                  color: trendColor,
                  curve: "linear",
                  data: blankUpcoming(revenueTrend.data, elapsedBuckets),
                  id: "revenue",
                  label: tDashboard("stats.revenue"),
                  showMark: elapsedBuckets === 1,
                  valueFormatter: (value) =>
                    value === null ? null : formatMoney(value, currency),
                },
              ]}
              gradientId="revenue"
              xAxis={[
                {
                  height: "auto",
                  data: trendLabels,
                  scaleType: "point",
                  tickInterval: (_, index) => (index + 1) % tickStep === 0,
                },
              ]}
              yAxis={[moneyAxis]}
            >
              <AreaGradient color={trendColor} id="revenue" />
            </StyledLineChart>
          </ChartCard>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <ChartCard
            chartHeight={250}
            loading={loading}
            period={periodLabel}
            title={tDashboard("charts.avgOrderValue")}
            value={
              <Typography component="p" variant="h4">
                {avgTotal === null ? "—" : formatMoney(avgTotal, currency)}
              </Typography>
            }
          >
            <StyledLineChart
              sx={{ minHeight: 250 }}
              hideLegend
              grid={{ horizontal: true }}
              margin={{ left: 0, bottom: 0 }}
              series={[
                {
                  area: true,
                  color: chartColor,
                  connectNulls: true,
                  curve: "linear",
                  data: avgValues,
                  id: "avg-order-value",
                  label: tDashboard("charts.avgOrderValue"),
                  showMark:
                    avgValues.filter((value) => value !== null).length === 1,
                  valueFormatter: (value) =>
                    value === null ? null : formatMoney(value, currency),
                },
              ]}
              gradientId="avg-order-value"
              xAxis={[
                {
                  height: "auto",
                  data: trendLabels,
                  scaleType: "point",
                  tickInterval: (_, index) => (index + 1) % tickStep === 0,
                },
              ]}
              yAxis={[moneyAxis]}
            >
              <AreaGradient color={chartColor} id="avg-order-value" />
            </StyledLineChart>
          </ChartCard>
        </Grid>
      </Grid>
    </>
  );
};

export default RevenueTrend;
