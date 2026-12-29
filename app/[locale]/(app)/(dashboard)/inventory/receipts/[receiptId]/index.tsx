"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";

import DataGrid from "@/components/DataGrid";
import DetailsCard from "@/components/DetailsCard";
import EmptyCell, { renderEmptyableCell } from "@/components/EmptyCell";

import { DATA_GRID_PROPS } from "@/constants/dataGrid";
import { DEFAULT_PAGINATION_QUERY } from "@/constants/pagination";

import { useFormatMoney } from "@/hooks/useFormatMoney";

import { Chip, Link } from "@mui/material";
import type { GridColDef } from "@mui/x-data-grid";

import type {
  InventoryReceipt,
  InventoryReceiptTransaction,
} from "@/types/inventory";

import { getHref } from "@/utils/href";
import { formatUnitPriceOf } from "@/utils/ingredients";
import { localize } from "@/utils/locale";

interface InventoryReceiptDetailProps {
  canViewPurchasing: boolean;
  currency: string | null | undefined;
  organizationSlug: string;
  receipt: InventoryReceipt;
}

const InventoryReceiptDetail = ({
  canViewPurchasing,
  currency,
  organizationSlug,
  receipt,
}: InventoryReceiptDetailProps) => {
  const format = useFormatter();

  const formatMoney = useFormatMoney();

  const locale = useLocale();

  const tCommon = useTranslations("common");
  const tInventory = useTranslations("inventory");

  const rows = receipt.inventoryTransactions;

  const items = [
    {
      key: "receivedAt",
      label: tInventory("receipts.receivedAt.label"),
      value: format.dateTime(new Date(receipt.receivedAt), "short"),
    },
    ...(canViewPurchasing
      ? [
          {
            key: "supplierName",
            label: tInventory("receipts.supplierName.label"),
            value: receipt.supplierName || <EmptyCell />,
          },
          {
            key: "purchaseOrderId",
            label: tInventory("purchaseOrders.label"),
            value: receipt.purchaseOrderId ? (
              <Link
                href={getHref(
                  `/inventory/purchase-orders/${receipt.purchaseOrderId}`,
                  { organization: organizationSlug },
                )}
                underline="hover"
              >
                {tInventory("purchaseOrders.actions.viewItems.title")}
              </Link>
            ) : (
              <EmptyCell />
            ),
          },
          {
            key: "totalCost",
            label: tInventory("receipts.totalCost.label"),
            value:
              receipt.totalCost == null
                ? tInventory("receipts.totalCost.unavailable")
                : formatMoney(Number(receipt.totalCost), currency, {
                    maximumFractionDigits: 2,
                  }),
          },
          {
            key: "supplierBill",
            label: tInventory("supplierBills.label"),
            value: receipt.supplierId ? (
              <Link
                href={getHref("/inventory/supplier-bills", {
                  ...DEFAULT_PAGINATION_QUERY,
                  organization: organizationSlug,
                })}
                underline="hover"
              >
                {tInventory(
                  receipt.supplierBillId
                    ? "receipts.supplierBill.billed"
                    : "receipts.supplierBill.unbilled",
                )}
              </Link>
            ) : (
              <EmptyCell />
            ),
          },
          ...(receipt.invoiceMissing
            ? [
                {
                  key: "invoiceMissing",
                  label: tInventory("receipts.invoiceMissing.label"),
                  value: (
                    <Chip
                      color="warning"
                      label={tInventory("receipts.invoiceMissing.yes")}
                      size="small"
                      variant="outlined"
                    />
                  ),
                },
              ]
            : []),
        ]
      : []),
    {
      key: "note",
      label: tInventory("receipts.note.label"),
      value: receipt.note || <EmptyCell />,
    },
    {
      key: "createdByName",
      label: tInventory("receipts.createdByName.label"),
      value: receipt.createdByName ?? tCommon("deletedAccount"),
    },
    {
      key: "createdByEmail",
      label: tInventory("receipts.createdByEmail.label"),
      value: receipt.createdByEmail || <EmptyCell />,
    },
    {
      key: "createdAt",
      label: tInventory("createdAt"),
      value: format.dateTime(new Date(receipt.createdAt), "short"),
    },
  ];

  const columns = useMemo<GridColDef[]>(
    () => [
      {
        field: "ingredientName",
        headerName: tInventory("ingredients.name.label"),
        valueGetter: (value: InventoryReceiptTransaction["ingredientName"]) =>
          localize(value, locale),
      },
      {
        field: "quantity",
        headerName: tCommon("quantity"),
        type: "number",
        valueFormatter: (value: string, row: InventoryReceiptTransaction) =>
          `${format.number(Number(value))} ${tInventory(`units.${row.unitCode}`)}`,
      },
      {
        field: "supplierLotNumber",
        headerName: tInventory("supplierLotNumber.label"),
        renderCell: renderEmptyableCell,
      },
      ...(canViewPurchasing
        ? [
            {
              field: "unitCost",
              headerName: tInventory("transactions.unitCost.label"),
              renderCell: renderEmptyableCell,
              type: "number" as const,
              valueFormatter: (
                value: InventoryReceiptTransaction["unitCost"],
                row: InventoryReceiptTransaction,
              ) =>
                value == null
                  ? ""
                  : formatUnitPriceOf(
                      Number(value),
                      { priceCurrency: currency, unitCode: row.unitCode },
                      { format, formatMoney, tCommon, tInventory },
                    ),
            },
            {
              field: "subtotal",
              headerName: tCommon("subtotal"),
              renderCell: renderEmptyableCell,
              type: "number" as const,
              valueFormatter: (
                value: InventoryReceiptTransaction["subtotal"],
              ) =>
                value == null
                  ? ""
                  : formatMoney(Number(value), currency, {
                      maximumFractionDigits: 2,
                    }),
            },
          ]
        : []),
    ],
    [
      canViewPurchasing,
      currency,
      format,
      formatMoney,
      locale,
      tCommon,
      tInventory,
    ],
  );

  return (
    <>
      <DetailsCard items={items} />
      <DataGrid
        {...DATA_GRID_PROPS}
        columns={columns}
        disableColumnFilter
        disableColumnMenu
        disableColumnSorting
        rows={rows}
      />
    </>
  );
};

export default InventoryReceiptDetail;
