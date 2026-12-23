"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useMemo } from "react";

import PointReportToolbar from "./PointReportToolbar";

import DataGrid from "@/components/DataGrid";
import { useReportMonth } from "@/components/ReportMonthToolbar";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";

import { useFormatMoney } from "@/hooks/useFormatMoney";

import { ListAlt } from "@mui/icons-material";
import { IconButton, Tooltip } from "@mui/material";
import {
  type GridColDef,
  type GridRenderCellParams,
  useGridApiRef,
} from "@mui/x-data-grid";

import type { PointReport, PointReportRow } from "@/types/points";

const POINT_FIELDS = [
  "earnedPoints",
  "grantedPoints",
  "redeemedPoints",
  "usedAtOwnStorePoints",
  "usedAtOtherStoresPoints",
  "otherStoresUsedHerePoints",
  "crossStoreNetPoints",
  "unusedRedeemedPoints",
  "revokedPoints",
  "cancelledPoints",
  "adjustedPoints",
  "settledPoints",
  "expiredPoints",
  "outstandingPoints",
  "unallocatedLegacyPoints",
] as const;

const AMOUNT_FIELDS = [
  "earnedAmount",
  "grantedAmount",
  "redeemedAmount",
  "expiredAmount",
  "outstandingAmount",
  "crossStoreNetAmount",
] as const;

interface PointReportsProps {
  report: PointReport;
}

const PointReports = ({ report }: PointReportsProps) => {
  const apiRef = useGridApiRef();

  const { changeMonth, isPending, month } = useReportMonth(report.month);

  const format = useFormatter();

  const formatMoney = useFormatMoney();

  const tOrganizations = useTranslations("organizations");
  const tPointReports = useTranslations("pointReports");

  const hasAmounts = report.accountingValuePerPoint != null;

  const columns = useMemo<GridColDef[]>(
    () => [
      {
        disableColumnMenu: true,
        disableExport: true,
        field: "actions",
        filterable: false,
        headerName: tOrganizations("actions.label"),
        renderCell: ({
          row: { month, organizationId },
        }: GridRenderCellParams<PointReportRow & { month: string }>) =>
          organizationId && (
            <Tooltip title={tPointReports("detail.label")}>
              <IconButton
                href={`/points/reports/${organizationId}?month=${month}`}
                size="small"
              >
                <ListAlt fontSize="small" />
              </IconButton>
            </Tooltip>
          ),
        resizable: false,
        sortable: false,
      },
      {
        field: "organizationName",
        headerName: tPointReports("organizationName"),
        valueGetter: (
          value: string | null,
          { organizationId }: PointReportRow,
        ) => (organizationId === null ? tPointReports("legacy") : value),
      },
      ...POINT_FIELDS.map(
        (field): GridColDef => ({
          field,
          headerName: tPointReports(field),
          type: "number",
          valueFormatter: (value: number) => format.number(value),
        }),
      ),
      {
        field: "discountAmount",
        headerName: tPointReports("discountAmount"),
        type: "number",
        valueFormatter: (value: number) => formatMoney(value, null),
      },
      ...(hasAmounts
        ? AMOUNT_FIELDS.map(
            (field): GridColDef => ({
              field,
              headerName: tPointReports(field),
              type: "number",
              valueFormatter: (value: number) => formatMoney(value, null),
              valueGetter: (_value, { amounts }: PointReportRow) =>
                amounts?.[field],
            }),
          )
        : []),
    ],
    [format, formatMoney, hasAmounts, tOrganizations, tPointReports],
  );

  useEffect(() => {
    const timeout = setTimeout(
      () => apiRef.current?.autosizeColumns(autosizeOptions),
      0,
    );

    return () => clearTimeout(timeout);
  }, [apiRef, report.month]);

  return (
    <>
      <PointReportToolbar
        accountingValuePerPoint={report.accountingValuePerPoint}
        month={month}
        onMonthChange={changeMonth}
      />
      <DataGrid
        {...DATA_GRID_PROPS}
        apiRef={apiRef}
        columns={columns}
        getRowId={({ organizationId }) => organizationId ?? ""}
        loading={isPending}
        rows={report.rows.map((row) => ({ ...row, month: report.month }))}
        slotProps={{
          ...DATA_GRID_PROPS.slotProps,
          toolbar: { exportDateField: "month" },
        }}
      />
    </>
  );
};

export default PointReports;
