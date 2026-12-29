"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useMemo } from "react";

import type { StoreSalesMetric } from "../definitions";

import DataGrid from "@/components/DataGrid";
import { renderEmptyableCell } from "@/components/EmptyCell";

import { useFormatMoney } from "@/hooks/useFormatMoney";

import { Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";
import type { GridColDef } from "@mui/x-data-grid";

import type {
  SalesReportGroupBy,
  StoreSalesReportResponse,
  StoreSalesRow,
} from "@/types/reports";

import { getOrganizationLabel } from "@/utils/organizations";

const SectionStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
}));

const SUMMARY_MONEY_FIELDS = ["revenue", "discount", "refunded"] as const;

const PERCENT_FORMAT = {
  maximumFractionDigits: 1,
  style: "percent",
} as const;

type DataGridProps = React.ComponentProps<typeof DataGrid>;

interface StoreSalesProps {
  currency: string;
  gridProps: Omit<DataGridProps, "columns" | "rows">;
  groupBy: SalesReportGroupBy;
  groupColumn: GridColDef;
  metric: StoreSalesMetric;
  report?: StoreSalesReportResponse;
  rowsApiRef: DataGridProps["apiRef"];
  storesApiRef: DataGridProps["apiRef"];
}

const StoreSales = ({
  currency,
  gridProps,
  groupBy,
  groupColumn,
  metric,
  report,
  rowsApiRef,
  storesApiRef,
}: StoreSalesProps) => {
  const format = useFormatter();

  const formatMoney = useFormatMoney();

  const tCommon = useTranslations("common");
  const tReports = useTranslations("reports");

  const stores = report?.stores ?? [];

  const storeColumns = useMemo<GridColDef[]>(() => {
    const moneyColumn = (field: string, headerName: string): GridColDef => ({
      field,
      headerName,
      renderCell: renderEmptyableCell,
      type: "number",
      valueFormatter: (value: number | null) =>
        value === null
          ? ""
          : formatMoney(value, currency, { maximumFractionDigits: 0 }),
    });

    return [
      {
        field: "name",
        headerName: tReports("invoices.store"),
        valueGetter: (
          _value: unknown,
          store: StoreSalesReportResponse["stores"][number],
        ) =>
          getOrganizationLabel(tCommon, {
            closedAt: store.closedAt ? new Date(store.closedAt) : null,
            name: store.name,
          }),
      },
      moneyColumn("net", tReports("sales.net")),
      {
        field: "netShare",
        headerName: tReports("storeSales.netShare"),
        renderCell: renderEmptyableCell,
        type: "number",
        valueFormatter: (value: number | null) =>
          value === null ? "" : format.number(value, PERCENT_FORMAT),
      },
      moneyColumn("dailyNet", tReports("storeSales.dailyNet")),
      {
        field: "salesDays",
        headerName: tReports("storeSales.salesDays"),
        type: "number",
      },
      {
        field: "orders",
        headerName: tReports("sales.orders"),
        type: "number",
      },
      moneyColumn(
        "averageOrderValue",
        tReports("storeSales.averageOrderValue"),
      ),
      ...SUMMARY_MONEY_FIELDS.map((field) =>
        moneyColumn(field, tReports(`sales.${field}`)),
      ),
    ];
  }, [currency, format, formatMoney, tCommon, tReports]);

  const formatMetric = (value: number | null) =>
    value === null
      ? ""
      : metric === "orders" || metric === "quantity"
        ? format.number(value)
        : formatMoney(value, currency);

  const rowColumns: GridColDef[] = [
    groupColumn,
    ...stores.map(
      ({ id, name }): GridColDef => ({
        field: id,
        headerName: name,
        renderCell: renderEmptyableCell,
        type: "number",
        valueFormatter: formatMetric,
        valueGetter: (_value: unknown, row: StoreSalesRow) =>
          row.stores.find(({ organizationId }) => organizationId === id)?.[
            metric
          ] ?? null,
      }),
    ),
    {
      field: "totals",
      headerName: tReports("sales.total"),
      type: "number",
      valueFormatter: formatMetric,
      valueGetter: (_value: unknown, { totals }: StoreSalesRow) =>
        totals[metric] ?? null,
    },
  ];

  return (
    <>
      <SectionStack>
        <Typography component="h2" variant="subtitle2">
          {tReports("storeSales.overview")}
        </Typography>
        <Typography color="textSecondary" variant="body2">
          {tReports("storeSales.note")}
        </Typography>
      </SectionStack>
      <DataGrid
        {...gridProps}
        apiRef={storesApiRef}
        columns={storeColumns}
        rows={stores}
      />
      <Typography component="h2" variant="subtitle2">
        {tReports("storeSales.breakdown", {
          groupBy: tReports(`groupBy.${groupBy}`),
          metric: tReports(`sales.${metric}`),
        })}
      </Typography>
      <DataGrid
        {...gridProps}
        apiRef={rowsApiRef}
        columns={rowColumns}
        getRowId={({ key }) => key}
        key={metric}
        rows={report?.rows ?? []}
      />
    </>
  );
};

export default StoreSales;
