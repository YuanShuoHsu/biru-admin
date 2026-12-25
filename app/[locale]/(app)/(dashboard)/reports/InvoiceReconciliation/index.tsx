"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useMemo } from "react";

import { toStoreDate } from "../definitions";

import { getInvoiceStoreColumns } from "./definitions";

import DataGrid from "@/components/DataGrid";
import { renderEmptyableCell } from "@/components/EmptyCell";
import OrderLink from "@/components/OrderLink";

import { useFormatMoney } from "@/hooks/useFormatMoney";

import { Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";
import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";

import { invoiceReconciliationDifferenceKindValues } from "@/types/api";
import type {
  InvoicePeriodReportStore,
  InvoiceReconciliation as InvoiceReconciliationResult,
  InvoiceReconciliationDifference,
} from "@/types/reports";

const SummaryStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
}));

const TotalsStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  columnGap: theme.spacing(3),
  rowGap: theme.spacing(0.5),
}));

const SOURCES = ["biru", "ecpay"] as const;

interface InvoiceReconciliationProps {
  currency: string;
  gridProps: Omit<React.ComponentProps<typeof DataGrid>, "columns" | "rows">;
  reconciliation: InvoiceReconciliationResult | null;
  stores: InvoicePeriodReportStore[];
}

const InvoiceReconciliation = ({
  currency,
  gridProps,
  reconciliation,
  stores,
}: InvoiceReconciliationProps) => {
  const format = useFormatter();

  const formatMoney = useFormatMoney();

  const tOrders = useTranslations("orders");
  const tReports = useTranslations("reports");

  const columns = useMemo<GridColDef[]>(
    () => [
      ...getInvoiceStoreColumns(tReports("invoices.store"), stores),
      {
        field: "kind",
        headerName: tReports("invoices.anomaly.kind"),
        type: "singleSelect",
        valueOptions: invoiceReconciliationDifferenceKindValues.map(
          (value) => ({
            label: tReports(`invoices.reconciliation.kind.${value}`),
            value,
          }),
        ),
      },
      {
        field: "invoiceNumber",
        headerName: tOrders("detail.invoice.invoiceNumber"),
      },
      {
        field: "confirmationNumber",
        headerName: tReports("invoices.anomaly.confirmationNumber"),
        renderCell: (
          params: GridRenderCellParams<InvoiceReconciliationDifference>,
        ) =>
          params.row.confirmationNumber && params.row.organizationSlug ? (
            <OrderLink
              confirmationNumber={params.row.confirmationNumber}
              organizationSlug={params.row.organizationSlug}
            />
          ) : (
            renderEmptyableCell(params)
          ),
        valueGetter: (
          value: InvoiceReconciliationDifference["confirmationNumber"],
          { orderId }: InvoiceReconciliationDifference,
        ) =>
          orderId === null
            ? tReports("invoices.reconciliation.noOrder")
            : value,
      },
      ...SOURCES.map((source) => ({
        field: `${source}Amount`,
        headerName: tReports(`invoices.reconciliation.${source}Amount`),
        renderCell: renderEmptyableCell,
        type: "number" as const,
        valueFormatter: (value: number | null) =>
          value === null ? "" : formatMoney(value, currency),
      })),
      ...SOURCES.map((source) => ({
        field: `${source}Voided`,
        headerName: tReports(`invoices.reconciliation.${source}Status`),
        renderCell: renderEmptyableCell,
        type: "singleSelect" as const,
        valueGetter: (value: boolean | null) =>
          value === null ? null : value ? "voided" : "issued",
        valueOptions: (["issued", "voided"] as const).map((value) => ({
          label: tOrders(`invoiceStatusValue.${value}`),
          value,
        })),
      })),
    ],
    [currency, formatMoney, stores, tOrders, tReports],
  );

  const differences = reconciliation?.differences ?? [];
  const unmatchedCount = differences.filter(
    ({ orderId }) => orderId === null,
  ).length;

  return (
    <>
      <SummaryStack>
        <TotalsStack direction="row">
          <Typography variant="subtitle2">
            {tReports("invoices.reconciliation.title")}
          </Typography>
          <Typography variant="body2">
            {reconciliation
              ? tReports("invoices.reconciliation.checkedThrough", {
                  checkedAt: format.dateTime(
                    new Date(reconciliation.checkedAt),
                    "dateTime",
                  ),
                  date: format.dateTime(
                    toStoreDate(reconciliation.checkedThrough).toDate(),
                    "date",
                  ),
                })
              : tReports("invoices.reconciliation.never")}
          </Typography>
          {reconciliation && (
            <Typography variant="body2">
              {tReports("invoices.reconciliation.differences", {
                count: differences.length,
              })}
            </Typography>
          )}
        </TotalsStack>
        {reconciliation &&
          SOURCES.map((source) => (
            <TotalsStack direction="row" key={source}>
              <Typography variant="subtitle2">
                {tReports(`invoices.reconciliation.${source}`)}
              </Typography>
              <Typography variant="body2">
                {tReports("invoices.count", {
                  count: reconciliation[`${source}Count`],
                })}
              </Typography>
              <Typography variant="body2">
                {tReports("invoices.amount")}{" "}
                {formatMoney(reconciliation[`${source}Amount`], currency)}
              </Typography>
            </TotalsStack>
          ))}
        <Typography color="textSecondary" variant="body2">
          {tReports("invoices.reconciliation.note")}
        </Typography>
        {unmatchedCount > 0 && (
          <Typography color="textSecondary" variant="body2">
            {tReports("invoices.reconciliation.unmatched", {
              count: unmatchedCount,
            })}
          </Typography>
        )}
      </SummaryStack>
      {differences.length > 0 && (
        <DataGrid
          {...gridProps}
          columns={columns}
          getRowId={({ invoiceNumber, kind }) => `${kind}-${invoiceNumber}`}
          rows={differences}
        />
      )}
    </>
  );
};

export default InvoiceReconciliation;
