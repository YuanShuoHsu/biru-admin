"use client";

import { useTranslations } from "next-intl";

import AreaGradient from "../AreaGradient";
import ChartCard from "../ChartCard";
import type { DashboardLinkPeriod, DashboardRange } from "../definitions";
import { StyledBarChart } from "../styled";
import { useDashboardCharts } from "../useDashboardCharts";

import { Grid, Typography } from "@mui/material";

import {
  servingTemperatureLevelValues,
  sweetnessLevelValues,
} from "@/types/api";
import type { OrderStatsResponse } from "@/types/orders";

import { emptyWhenAllZero, getSalesReportHref } from "@/utils/dashboard";

export interface MenuItemSales {
  id: string;
  name: string;
  quantity: number;
}

interface MenusProps {
  linkPeriod?: DashboardLinkPeriod;
  loading?: boolean;
  orderStats?: OrderStatsResponse | null;
  range?: DashboardRange;
  slowItems?: MenuItemSales[];
  topItems?: MenuItemSales[];
}

const Menus = ({
  linkPeriod,
  loading = false,
  orderStats,
  range,
  slowItems = [],
  topItems = [],
}: MenusProps) => {
  const tDashboard = useTranslations("dashboard");
  const tMenus = useTranslations("menus");
  const tOrder = useTranslations("order");

  const { chartColor, countXAxis, periodLabel, warningColor } =
    useDashboardCharts(range);

  const reportHref =
    orderStats?.previous.revenue === undefined
      ? undefined
      : getSalesReportHref(linkPeriod, "menuItem");

  const modifiers = orderStats?.modifiers ?? [];
  const modifierLabels = new Map(
    modifiers.map(({ modifierGroupName, modifierId, modifierName }) => [
      modifierId,
      tDashboard("charts.modifierOption", {
        group: modifierGroupName,
        option: modifierName,
      }),
    ]),
  );
  const topItemNames = new Map(topItems.map(({ id, name }) => [id, name]));
  const slowItemNames = new Map(slowItems.map(({ id, name }) => [id, name]));

  const sweetnessLevels = emptyWhenAllZero(
    sweetnessLevelValues.map((level) => ({
      count:
        orderStats?.sweetnessLevels.find((entry) => entry.level === level)
          ?.sold ?? 0,
      label: tOrder(`menuItem.sweetnessLevels.${level}`),
    })),
  );

  const servingTemperatureLevels = emptyWhenAllZero(
    servingTemperatureLevelValues.map((level) => ({
      count:
        orderStats?.servingTemperatureLevels.find(
          (entry) => entry.level === level,
        )?.sold ?? 0,
      label: tOrder(`menuItem.servingTemperatureLevels.${level}`),
    })),
  );

  return (
    <>
      <Typography component="h2" variant="h6">
        {tMenus("label")}
      </Typography>
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 6 }}>
          <ChartCard
            chartHeight={300}
            href={reportHref}
            linkHeaderOnly
            loading={loading}
            period={periodLabel}
            title={tDashboard("charts.topItems")}
          >
            <StyledBarChart
              sx={{ minHeight: 300 }}
              hideLegend
              grid={{ vertical: true }}
              margin={{ left: 0, bottom: 0 }}
              series={[
                {
                  color: chartColor,
                  data: topItems.map(({ quantity }) => quantity),
                  label: tDashboard("charts.topItems"),
                  layout: "horizontal",
                },
              ]}
              gradientId="top-items"
              xAxis={[countXAxis]}
              yAxis={[
                {
                  data: topItems.map(({ id }) => id),
                  scaleType: "band",
                  valueFormatter: (id: string) => topItemNames.get(id) ?? id,
                  width: "auto",
                },
              ]}
            >
              <AreaGradient color={chartColor} horizontal id="top-items" />
            </StyledBarChart>
          </ChartCard>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <ChartCard
            chartHeight={300}
            loading={loading}
            period={periodLabel}
            title={tDashboard("charts.slowItems")}
          >
            <StyledBarChart
              sx={{ minHeight: 300 }}
              hideLegend
              grid={{ vertical: true }}
              margin={{ left: 0, bottom: 0 }}
              series={[
                {
                  color: warningColor,
                  data: slowItems.map(({ quantity }) => quantity),
                  label: tDashboard("charts.slowItems"),
                  layout: "horizontal",
                },
              ]}
              gradientId="slow-items"
              xAxis={[countXAxis]}
              yAxis={[
                {
                  data: slowItems.map(({ id }) => id),
                  scaleType: "band",
                  valueFormatter: (id: string) => slowItemNames.get(id) ?? id,
                  width: "auto",
                },
              ]}
            >
              <AreaGradient color={warningColor} horizontal id="slow-items" />
            </StyledBarChart>
          </ChartCard>
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <ChartCard
            chartHeight={300}
            loading={loading}
            period={periodLabel}
            title={tDashboard("charts.topModifiers")}
          >
            <StyledBarChart
              sx={{ minHeight: 300 }}
              hideLegend
              grid={{ vertical: true }}
              margin={{ left: 0, bottom: 0 }}
              series={[
                {
                  color: chartColor,
                  data: modifiers.map(({ sold }) => sold),
                  label: tDashboard("charts.topModifiers"),
                  layout: "horizontal",
                },
              ]}
              gradientId="top-modifiers"
              xAxis={[countXAxis]}
              yAxis={[
                {
                  data: modifiers.map(({ modifierId }) => modifierId),
                  scaleType: "band",
                  valueFormatter: (id: string) => modifierLabels.get(id) ?? id,
                  width: "auto",
                },
              ]}
            >
              <AreaGradient color={chartColor} horizontal id="top-modifiers" />
            </StyledBarChart>
          </ChartCard>
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <ChartCard
            chartHeight={300}
            loading={loading}
            period={periodLabel}
            title={tDashboard("charts.sweetnessLevels")}
          >
            <StyledBarChart
              sx={{ minHeight: 300 }}
              hideLegend
              grid={{ vertical: true }}
              margin={{ left: 0, bottom: 0 }}
              series={[
                {
                  color: chartColor,
                  data: sweetnessLevels.map(({ count }) => count),
                  label: tDashboard("charts.sweetnessLevels"),
                  layout: "horizontal",
                },
              ]}
              gradientId="sweetness-levels"
              xAxis={[countXAxis]}
              yAxis={[
                {
                  data: sweetnessLevels.map(({ label }) => label),
                  scaleType: "band",
                  width: "auto",
                },
              ]}
            >
              <AreaGradient
                color={chartColor}
                horizontal
                id="sweetness-levels"
              />
            </StyledBarChart>
          </ChartCard>
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <ChartCard
            chartHeight={300}
            loading={loading}
            period={periodLabel}
            title={tDashboard("charts.servingTemperatureLevels")}
          >
            <StyledBarChart
              sx={{ minHeight: 300 }}
              hideLegend
              grid={{ vertical: true }}
              margin={{ left: 0, bottom: 0 }}
              series={[
                {
                  color: chartColor,
                  data: servingTemperatureLevels.map(({ count }) => count),
                  label: tDashboard("charts.servingTemperatureLevels"),
                  layout: "horizontal",
                },
              ]}
              gradientId="serving-temperature-levels"
              xAxis={[countXAxis]}
              yAxis={[
                {
                  data: servingTemperatureLevels.map(({ label }) => label),
                  scaleType: "band",
                  width: "auto",
                },
              ]}
            >
              <AreaGradient
                color={chartColor}
                horizontal
                id="serving-temperature-levels"
              />
            </StyledBarChart>
          </ChartCard>
        </Grid>
      </Grid>
    </>
  );
};

export default Menus;
