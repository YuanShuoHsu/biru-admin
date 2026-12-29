"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useMemo } from "react";

import { getInvoiceStoreColumns } from "../InvoiceReconciliation/definitions";

import DataGrid from "@/components/DataGrid";
import { renderEmptyableCell } from "@/components/EmptyCell";

import { useFormatMoney } from "@/hooks/useFormatMoney";

import { Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";
import type { GridColDef } from "@mui/x-data-grid";

import type {
  InputInvoiceReportResponse,
  MissingInputInvoice,
} from "@/types/reports";

const SummaryStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
}));

const TotalsStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  columnGap: theme.spacing(3),
  rowGap: theme.spacing(0.5),
}));

const AMOUNT_FIELDS = ["untaxedAmount", "taxAmount", "totalAmount"] as const;

type DataGridProps = React.ComponentProps<typeof DataGrid>;

interface InputInvoicesProps {
  currency: string;
  gridProps: Omit<DataGridProps, "columns" | "rows">;
  missingApiRef: DataGridProps["apiRef"];
  report?: InputInvoiceReportResponse;
  rowsApiRef: DataGridProps["apiRef"];
}

const InputInvoices = ({
  currency,
  gridProps,
  missingApiRef,
  report,
  rowsApiRef,
}: InputInvoicesProps) => {
  const format = useFormatter();

  const formatMoney = useFormatMoney();

  const tReports = useTranslations("reports");

  const stores = report?.stores;

  const columns = useMemo<GridColDef[]>(
    () => [
      ...getInvoiceStoreColumns(tReports("invoices.store"), stores),
      {
        field: "invoiceNumber",
        headerName: tReports("inputInvoices.invoiceNumber"),
      },
      {
        field: "invoiceDate",
        headerName: tReports("inputInvoices.invoiceDate"),
        type: "date",
        valueGetter: (value: string) => new Date(value),
        valueFormatter: (value: Date) => format.dateTime(value, "date"),
      },
      {
        field: "supplierName",
        headerName: tReports("inputInvoices.supplierName"),
      },
      {
        field: "supplierTaxId",
        headerName: tReports("inputInvoices.supplierTaxId"),
        renderCell: renderEmptyableCell,
      },
      ...AMOUNT_FIELDS.map((field) => ({
        field,
        headerName: tReports(`inputInvoices.${field}`),
        type: "number" as const,
        valueFormatter: (value: number) =>
          formatMoney(value, currency, { maximumFractionDigits: 2 }),
      })),
      {
        field: "inputTaxDeductible",
        headerName: tReports("inputInvoices.inputTaxDeductible"),
        type: "boolean",
      },
    ],
    [currency, format, formatMoney, stores, tReports],
  );

  const missingColumns = useMemo<GridColDef[]>(
    () => [
      ...getInvoiceStoreColumns(tReports("invoices.store"), stores),
      {
        field: "receivedAt",
        headerName: tReports("inputInvoices.missing.receivedAt"),
        type: "dateTime",
        valueGetter: (value: string) => new Date(value),
        valueFormatter: (value: Date) => format.dateTime(value, "dateTime"),
      },
      {
        field: "supplierName",
        headerName: tReports("inputInvoices.supplierName"),
      },
      {
        field: "totalCost",
        headerName: tReports("inputInvoices.missing.totalCost"),
        type: "number",
        renderCell: renderEmptyableCell,
        valueFormatter: (value: MissingInputInvoice["totalCost"]) =>
          value === null
            ? ""
            : formatMoney(value, currency, { maximumFractionDigits: 2 }),
      },
    ],
    [currency, format, formatMoney, stores, tReports],
  );

  return (
    <>
      {report && (
        <SummaryStack>
          {report.stores.length > 1 && (
            <Typography variant="body2">
              {tReports("invoices.stores", {
                stores: format.list(report.stores.map(({ name }) => name)),
              })}
            </Typography>
          )}
          {(["totals", "deductible"] as const).map((summary) => (
            <TotalsStack direction="row" key={summary}>
              <Typography variant="subtitle2">
                {tReports(`inputInvoices.summary.${summary}`)}
              </Typography>
              <Typography variant="body2">
                {tReports("invoices.count", { count: report[summary].count })}
              </Typography>
              {AMOUNT_FIELDS.map((field) => (
                <Typography key={field} variant="body2">
                  {tReports(`inputInvoices.${field}`)}{" "}
                  {formatMoney(report[summary][field], currency, {
                    maximumFractionDigits: 2,
                  })}
                </Typography>
              ))}
            </TotalsStack>
          ))}
          <Typography color="textSecondary" variant="body2">
            {tReports("inputInvoices.note")}
          </Typography>
        </SummaryStack>
      )}
      <DataGrid
        {...gridProps}
        apiRef={rowsApiRef}
        columns={columns}
        rows={report?.rows ?? []}
      />
      {report && (
        <SummaryStack>
          <Typography variant="subtitle2">
            {tReports("inputInvoices.missing.title", {
              count: report.missing.length,
            })}
          </Typography>
          <Typography color="textSecondary" variant="body2">
            {tReports("inputInvoices.missing.note")}
          </Typography>
        </SummaryStack>
      )}
      <DataGrid
        {...gridProps}
        apiRef={missingApiRef}
        columns={missingColumns}
        getRowId={({ receiptId }) => receiptId}
        rows={report?.missing ?? []}
      />
    </>
  );
};

export default InputInvoices;
