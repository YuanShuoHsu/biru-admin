"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useCallback, useMemo } from "react";
import useSWR from "swr";

import PriceImpactDialog from "./PriceImpactDialog";

import DataGrid from "@/components/DataGrid";
import { renderEmptyableCell } from "@/components/EmptyCell";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";
import { DEFAULT_PAGE_SIZE, getPageSizeOptions } from "@/constants/pagination";

import { useDataGridQueryState } from "@/hooks/useDataGridQueryState";
import { useFormatMoney } from "@/hooks/useFormatMoney";

import { Calculate } from "@mui/icons-material";
import { IconButton, Tooltip } from "@mui/material";
import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";
import { useGridApiRef } from "@mui/x-data-grid";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  Ingredient,
  IngredientPriceHistory as IngredientPriceHistoryRow,
  IngredientPriceHistoryListResponse,
} from "@/types/inventory";

import { getGridSearchParams } from "@/utils/dataGrid";
import { fetcher } from "@/utils/fetcher";
import { formatUnitPriceOf } from "@/utils/ingredients";

interface IngredientPriceHistoryProps {
  canViewImpact?: boolean;
  ingredient?: Ingredient;
  loading?: boolean;
  page?: number;
  pageSize?: number;
  rowCount?: number;
  rows?: IngredientPriceHistoryRow[];
}

const IngredientPriceHistory = ({
  canViewImpact = false,
  ingredient,
  loading = false,
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
  rowCount: initialRowCount = 0,
  rows: initialRows = [],
}: IngredientPriceHistoryProps) => {
  const { handlePaginationModelChange, paginationModel } =
    useDataGridQueryState({ page, pageSize });

  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const formatMoney = useFormatMoney();

  const apiRef = useGridApiRef();

  const tCommon = useTranslations("common");
  const tInventory = useTranslations("inventory");

  const {
    data: { data: rows, total: rowCount } = {
      data: initialRows,
      total: initialRowCount,
    },
    isValidating,
  } = useSWR(
    !loading &&
      ingredient &&
      `/api/ingredients/${ingredient.id}/price-history?${getGridSearchParams({
        page: paginationModel.page + 1,
        pageSize: paginationModel.pageSize,
      }).toString()}`,
    (url: string) => fetcher<IngredientPriceHistoryListResponse>(url),
    {
      fallbackData: { data: initialRows, total: initialRowCount },
      keepPreviousData: true,
      onSuccess: () => {
        setTimeout(() => {
          apiRef.current?.autosizeColumns(autosizeOptions);
        }, 0);
      },
    },
  );

  const handleViewImpact = useCallback(
    (row: IngredientPriceHistoryRow) => {
      if (!ingredient) return;

      setDialog({
        content: <PriceImpactDialog history={row} ingredient={ingredient} />,
        maxWidth: "md",
        open: true,
        showCancel: false,
        title: tInventory("priceHistory.impact.title", {
          date: format.dateTime(new Date(row.createdAt), "short"),
        }),
      });
    },
    [format, ingredient, setDialog, tInventory],
  );

  const columns = useMemo<GridColDef[]>(
    () => [
      ...(canViewImpact
        ? [
            {
              disableColumnMenu: true,
              disableExport: true,
              field: "actions",
              headerName: tInventory("ingredients.actions.label"),
              renderCell: ({
                row,
              }: GridRenderCellParams<IngredientPriceHistoryRow>) => (
                <Tooltip
                  title={tInventory("priceHistory.actions.viewImpact.title")}
                >
                  <IconButton
                    onClick={() => handleViewImpact(row)}
                    size="small"
                  >
                    <Calculate fontSize="small" />
                  </IconButton>
                </Tooltip>
              ),
              resizable: false,
            },
          ]
        : []),
      {
        field: "createdAt",
        headerName: tInventory("priceHistory.createdAt.label"),
        valueFormatter: (value: string) =>
          format.dateTime(new Date(value), "short"),
      },
      {
        field: "price",
        headerName: tInventory("ingredients.price.label"),
        type: "number",
        valueFormatter: (value: string, row: IngredientPriceHistoryRow) =>
          formatMoney(Number(value), row.priceCurrency),
      },
      {
        field: "packageQuantity",
        headerName: tInventory("ingredients.eligibleQuantity.label"),
        renderCell: renderEmptyableCell,
        type: "number",
        valueFormatter: (
          value: string | null,
          row: IngredientPriceHistoryRow,
        ) =>
          value && row.packageUnitCode
            ? `${format.number(Number(value))} ${tInventory(`units.${row.packageUnitCode}`)}`
            : "",
      },
      {
        field: "unitPrice",
        headerName: tInventory("ingredients.unitPrice.label"),
        renderCell: renderEmptyableCell,
        type: "number",
        valueFormatter: (
          value: number | null,
          row: IngredientPriceHistoryRow,
        ) =>
          value == null || !ingredient
            ? ""
            : formatUnitPriceOf(
                value,
                {
                  priceCurrency: row.priceCurrency,
                  unitCode: ingredient.unitCode,
                },
                { format, formatMoney, tCommon, tInventory },
              ),
      },
      {
        field: "supplierName",
        headerName: tInventory("ingredients.supplierId.label"),
        renderCell: renderEmptyableCell,
      },
      {
        field: "createdByName",
        headerName: tInventory("priceHistory.createdByName.label"),
        renderCell: renderEmptyableCell,
        valueGetter: (value: string | null, row: IngredientPriceHistoryRow) =>
          row.createdBy ? (value ?? tCommon("deletedAccount")) : null,
      },
      {
        field: "createdByEmail",
        headerName: tInventory("priceHistory.createdByEmail.label"),
        renderCell: renderEmptyableCell,
      },
    ],
    [
      canViewImpact,
      format,
      formatMoney,
      handleViewImpact,
      ingredient,
      tCommon,
      tInventory,
    ],
  );

  return (
    <DataGrid
      {...DATA_GRID_PROPS}
      apiRef={apiRef}
      columns={columns}
      disableColumnFilter
      disableColumnSorting
      loading={loading || isValidating}
      onPaginationModelChange={handlePaginationModelChange}
      pageSizeOptions={getPageSizeOptions(paginationModel.pageSize)}
      paginationMode="server"
      paginationModel={paginationModel}
      rowCount={rowCount}
      rows={rows}
      slotProps={{
        ...DATA_GRID_PROPS.slotProps,
        toolbar: {
          disableQuickFilter: true,
          exportDateField: "createdAt",
        },
      }}
    />
  );
};

export default IngredientPriceHistory;
