"use client";

// https://mui.com/x/react-charts/scatter/
// https://mui.com/x/react-charts/reference-line/

import { useFormatter, useTranslations } from "next-intl";

import { useFormatMoney } from "@/hooks/useFormatMoney";

import { Box } from "@mui/material";
import { styled, useTheme } from "@mui/material/styles";
import { ChartsReferenceLine } from "@mui/x-charts/ChartsReferenceLine";
import { ScatterChart } from "@mui/x-charts/ScatterChart";

import { menuEngineeringCategoryValues } from "@/types/api";
import type {
  MenuEngineeringCategory,
  MenuEngineeringReportResponse,
} from "@/types/reports";

const ChartBox = styled(Box)({
  height: 360,
});

interface MenuEngineeringChartProps {
  currency: string;
  loading: boolean;
  report?: MenuEngineeringReportResponse;
}

const MenuEngineeringChart = ({
  currency,
  loading,
  report,
}: MenuEngineeringChartProps) => {
  const format = useFormatter();

  const formatMoney = useFormatMoney();

  const tReports = useTranslations("reports");

  const theme = useTheme();

  const colors: Record<MenuEngineeringCategory, string> = {
    dog: theme.vars.palette.error.main,
    plowhorse: theme.vars.palette.warning.main,
    puzzle: theme.vars.palette.info.main,
    star: theme.vars.palette.success.main,
  };

  const points = report?.points ?? [];

  const series = menuEngineeringCategoryValues.map((category) => {
    const categoryPoints = points.filter(
      (point) => point.category === category,
    );

    return {
      color: colors[category],
      data: categoryPoints.map(({ menuItemId, quantity, unitGrossProfit }) => ({
        id: menuItemId,
        x: quantity,
        y: unitGrossProfit,
      })),
      id: category,
      label: tReports(`menuEngineering.category.${category}`),
      valueFormatter: (
        _value: unknown,
        { dataIndex }: { dataIndex: number },
      ) => {
        const { name, quantity, unitGrossProfit } = categoryPoints[dataIndex];

        return tReports("menuEngineering.chart.point", {
          name,
          quantity,
          unitGrossProfit: formatMoney(unitGrossProfit, currency),
        });
      },
    };
  });

  return (
    <ChartBox>
      <ScatterChart
        grid={{ horizontal: true, vertical: true }}
        loading={loading}
        series={series}
        xAxis={[
          {
            height: "auto",
            label: tReports("menuEngineering.item.quantity"),
            min: 0,
            valueFormatter: (value: number) => format.number(value),
          },
        ]}
        yAxis={[
          {
            label: tReports("menuEngineering.item.unitGrossProfit"),
            valueFormatter: (value: number) => formatMoney(value, currency),
            width: 80,
          },
        ]}
      >
        {report?.popularityThreshold != null && (
          <ChartsReferenceLine
            label={tReports("menuEngineering.chart.popularityThreshold")}
            labelAlign="end"
            lineStyle={{ strokeDasharray: "4 4" }}
            x={report.popularityThreshold}
          />
        )}
        {report?.marginThreshold != null && (
          <ChartsReferenceLine
            label={tReports("menuEngineering.chart.marginThreshold")}
            labelAlign="end"
            lineStyle={{ strokeDasharray: "4 4" }}
            y={report.marginThreshold}
          />
        )}
      </ScatterChart>
    </ChartBox>
  );
};

export default MenuEngineeringChart;
