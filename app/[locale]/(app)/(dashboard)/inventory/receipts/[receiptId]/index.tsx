"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";

import DataGrid from "@/components/DataGrid";
import DetailsCard from "@/components/DetailsCard";
import EmptyCell, { renderEmptyableCell } from "@/components/EmptyCell";

import { DATA_GRID_PROPS } from "@/constants/dataGrid";

import { useFormatMoney } from "@/hooks/useFormatMoney";

import type { GridColDef } from "@mui/x-data-grid";

import type {
  InventoryReceipt,
  InventoryReceiptTransaction,
} from "@/types/inventory";

import { formatUnitPriceOf } from "@/utils/ingredients";
import { localize } from "@/utils/locale";

interface InventoryReceiptDetailProps {
  canViewPurchasing: boolean;
  currency: string | null | undefined;
  receipt: InventoryReceipt;
}

const InventoryReceiptDetail = ({
  canViewPurchasing,
  currency,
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
        ]
      : []),
    {
      key: "note",
      label: tInventory("receipts.note.label"),
      value: receipt.note || <EmptyCell />,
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
