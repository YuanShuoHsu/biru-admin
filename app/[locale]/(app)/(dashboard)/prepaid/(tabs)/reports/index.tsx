"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useMemo } from "react";

import DataGrid from "@/components/DataGrid";
import ReportMonthToolbar, {
  useReportMonth,
} from "@/components/ReportMonthToolbar";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";

import { useFormatMoney } from "@/hooks/useFormatMoney";

import { type GridColDef, useGridApiRef } from "@mui/x-data-grid";

import type { PrepaidReport } from "@/types/prepaid";

const QUANTITY_FIELDS = [
  "soldQuantity",
  "redeemedQuantity",
  "refundedQuantity",
  "outstandingQuantity",
  "giftRedeemedQuantity",
] as const;

const AMOUNT_FIELDS = [
  "soldAmount",
  "redeemedAmount",
  "refundedAmount",
  "outstandingAmount",
  "redeemedAtOtherStoresAmount",
  "otherStoresRedeemedHereAmount",
  "crossStoreNetAmount",
] as const;

interface PrepaidReportsProps {
  report: PrepaidReport;
}

const PrepaidReports = ({ report }: PrepaidReportsProps) => {
  const apiRef = useGridApiRef();

  const { changeMonth, isPending, month } = useReportMonth(report.month);

  const format = useFormatter();

  const formatMoney = useFormatMoney();

  const tPrepaid = useTranslations("prepaid");

  const columns = useMemo<GridColDef[]>(
    () => [
      {
        field: "organizationName",
        headerName: tPrepaid("reports.organizationName"),
      },
      ...QUANTITY_FIELDS.map(
        (field): GridColDef => ({
          field,
          headerName: tPrepaid(`reports.${field}`),
          type: "number",
          valueFormatter: (value: number) => format.number(value),
        }),
      ),
      ...AMOUNT_FIELDS.map(
        (field): GridColDef => ({
          field,
          headerName: tPrepaid(`reports.${field}`),
          type: "number",
          valueFormatter: (value: number) => formatMoney(value, null),
        }),
      ),
    ],
    [format, formatMoney, tPrepaid],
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
      <ReportMonthToolbar
        description={tPrepaid("reports.total", {
          amount: report.total.outstandingAmount,
          quantity: report.total.outstandingQuantity,
        })}
        label={tPrepaid("reports.month")}
        month={month}
        onMonthChange={changeMonth}
      />
      <DataGrid
        {...DATA_GRID_PROPS}
        apiRef={apiRef}
        columns={columns}
        getRowId={({ organizationId }) => organizationId}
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

export default PrepaidReports;
