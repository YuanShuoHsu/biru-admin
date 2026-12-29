"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useCallback, useMemo } from "react";
import useSWR from "swr";

import InventoryReceiptDialog, {
  INVENTORY_RECEIPT_FORM_ID,
} from "./InventoryReceiptDialog";

import DataGrid from "@/components/DataGrid";
import EmptyCell, { renderEmptyableCell } from "@/components/EmptyCell";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";
import { DEFAULT_PAGE_SIZE, getPageSizeOptions } from "@/constants/pagination";

import { useDataGridQueryState } from "@/hooks/useDataGridQueryState";
import {
  useBooleanFilterOperators,
  useDateFilterOperators,
  useNumberFilterOperators,
  useStringFilterOperators,
} from "@/hooks/useFilterOperators";
import { useFormatMoney } from "@/hooks/useFormatMoney";

import { useRouter } from "@/i18n/navigation";

import { Add, ListAlt } from "@mui/icons-material";
import { Button, Chip, IconButton, Stack, Tooltip } from "@mui/material";
import { styled } from "@mui/material/styles";
import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";
import { useGridApiRef } from "@mui/x-data-grid";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { FilterOperator, SortDirection } from "@/types/dataGrid";
import type {
  InventoryReceiptFilterField,
  InventoryReceiptListResponse,
  InventoryReceiptSortField,
  InventoryReceiptSummary,
} from "@/types/inventory";
import type { Organization } from "@/types/organizations";

import { getDataGridSearchParams } from "@/utils/dataGrid";
import { fetcher } from "@/utils/fetcher";
import { getHref } from "@/utils/href";

const ActionsStack = styled(Stack)(({ theme }) => ({
  height: "100%",
  alignItems: "center",
  gap: theme.spacing(1),
}));

const ToolbarStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(2),
}));

interface InventoryReceiptsProps {
  canCreate?: boolean;
  canUpdateInventory?: boolean;
  canViewPurchasing?: boolean;
  filterField?: InventoryReceiptFilterField;
  filterOperator?: FilterOperator;
  filterValue?: string;
  loading?: boolean;
  organization?: Organization;
  page?: number;
  pageSize?: number;
  quickFilterValue?: string;
  rowCount?: number;
  rows?: InventoryReceiptSummary[];
  sortBy?: InventoryReceiptSortField;
  sortDirection?: SortDirection;
}

const InventoryReceipts = ({
  canCreate = false,
  canUpdateInventory = false,
  canViewPurchasing = false,
  filterField,
  filterOperator,
  filterValue,
  loading = false,
  organization,
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
  quickFilterValue,
  rowCount: initialRowCount = 0,
  rows: initialRows = [],
  sortBy,
  sortDirection,
}: InventoryReceiptsProps) => {
  const organizationSlug = organization?.slug ?? "";
  const currency = organization?.currency ?? "";

  const {
    filterModel,
    handleFilterModelChange,
    handlePaginationModelChange,
    handleSortModelChange,
    paginationModel,
    sortModel,
  } = useDataGridQueryState({
    filterField,
    filterOperator,
    filterValue,
    page,
    pageSize,
    quickFilterValue,
    sortBy,
    sortDirection,
  });

  const { setDialog } = useDialogStore((state) => state);

  const booleanFilterOperators = useBooleanFilterOperators();
  const dateFilterOperators = useDateFilterOperators();
  const numberFilterOperators = useNumberFilterOperators();
  const stringFilterOperators = useStringFilterOperators();

  const format = useFormatter();

  const formatMoney = useFormatMoney();

  const router = useRouter();

  const apiRef = useGridApiRef();

  const tCommon = useTranslations("common");
  const tInventory = useTranslations("inventory");

  const {
    data: { data: rows, total: rowCount } = {
      data: initialRows,
      total: initialRowCount,
    },
    isValidating,
    mutate,
  } = useSWR(
    !loading && [
      `/api/organizations/${organizationSlug}/inventory/receipts`,
      filterModel.items[0]?.field,
      filterModel.items[0]?.operator,
      filterModel.items[0]?.value,
      filterModel.quickFilterValues,
      paginationModel.page,
      paginationModel.pageSize,
      sortModel,
    ],
    async () =>
      fetcher<InventoryReceiptListResponse>(
        `/api/organizations/${organizationSlug}/inventory/receipts?${getDataGridSearchParams(paginationModel, filterModel, sortModel)}`,
      ),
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

  const handleCreateReceipt = () =>
    setDialog({
      content: (
        <InventoryReceiptDialog
          canUpdateInventory={canUpdateInventory}
          canViewPurchasing={canViewPurchasing}
          mutate={mutate}
          organizationSlug={organizationSlug}
        />
      ),
      formId: INVENTORY_RECEIPT_FORM_ID,
      maxWidth: "md",
      open: true,
      title: tInventory("receipts.actions.create.title"),
    });

  const handleViewItems = useCallback(
    ({ id }: InventoryReceiptSummary) =>
      router.push(
        getHref(`/inventory/receipts/${id}`, {
          organization: organizationSlug,
        }),
      ),
    [organizationSlug, router],
  );

  const columns = useMemo<GridColDef[]>(
    () => [
      {
        disableColumnMenu: true,
        disableExport: true,
        field: "actions",
        filterable: false,
        headerName: tInventory("receipts.actions.label"),
        renderCell: ({
          row,
        }: GridRenderCellParams<InventoryReceiptSummary>) => (
          <ActionsStack direction="row">
            <Tooltip title={tInventory("receipts.actions.viewItems.title")}>
              <IconButton onClick={() => handleViewItems(row)} size="small">
                <ListAlt fontSize="small" />
              </IconButton>
            </Tooltip>
          </ActionsStack>
        ),
        resizable: false,
        sortable: false,
      },
      {
        field: "receivedAt",
        filterOperators: dateFilterOperators,
        headerName: tInventory("receipts.receivedAt.label"),
        valueFormatter: (value: string) =>
          format.dateTime(new Date(value), "short"),
      },
      ...(canViewPurchasing
        ? [
            {
              field: "supplierName",
              filterOperators: stringFilterOperators,
              headerName: `${tInventory("receipts.supplierName.label")} ${tCommon("optional")}`,
              renderCell: renderEmptyableCell,
            },
          ]
        : []),
      {
        field: "itemCount",
        filterOperators: numberFilterOperators,
        headerName: tInventory("receipts.itemCount.label"),
        type: "number",
      },
      ...(canViewPurchasing
        ? [
            {
              field: "totalCost",
              filterOperators: numberFilterOperators,
              headerName: tInventory("receipts.totalCost.label"),
              type: "number" as const,
              valueFormatter: (value: InventoryReceiptSummary["totalCost"]) =>
                value == null
                  ? tInventory("receipts.totalCost.unavailable")
                  : formatMoney(Number(value), currency, {
                      maximumFractionDigits: 2,
                    }),
            },
            {
              field: "invoiceMissing",
              filterOperators: booleanFilterOperators,
              headerName: tInventory("receipts.invoiceMissing.label"),
              renderCell: ({
                value,
              }: GridRenderCellParams<InventoryReceiptSummary>) =>
                value ? (
                  <Chip
                    color="warning"
                    label={tInventory("receipts.invoiceMissing.yes")}
                    size="small"
                    variant="outlined"
                  />
                ) : (
                  <EmptyCell />
                ),
              type: "boolean" as const,
            },
          ]
        : []),
      {
        field: "note",
        filterOperators: stringFilterOperators,
        headerName: `${tInventory("receipts.note.label")} ${tCommon("optional")}`,
        maxWidth: 320,
        renderCell: renderEmptyableCell,
      },
      {
        field: "createdAt",
        filterOperators: dateFilterOperators,
        headerName: tInventory("createdAt"),
        valueFormatter: (value: string) =>
          format.dateTime(new Date(value), "short"),
      },
    ],
    [
      booleanFilterOperators,
      canViewPurchasing,
      currency,
      dateFilterOperators,
      format,
      formatMoney,
      handleViewItems,
      numberFilterOperators,
      stringFilterOperators,
      tCommon,
      tInventory,
    ],
  );

  return (
    <>
      {canCreate && (
        <ToolbarStack direction="row">
          <Button
            onClick={handleCreateReceipt}
            size="small"
            startIcon={<Add />}
            variant="contained"
          >
            {tInventory("receipts.actions.create.title")}
          </Button>
        </ToolbarStack>
      )}
      <DataGrid
        {...DATA_GRID_PROPS}
        apiRef={apiRef}
        columns={columns}
        filterMode="server"
        filterModel={filterModel}
        loading={loading || isValidating}
        onFilterModelChange={handleFilterModelChange}
        onPaginationModelChange={handlePaginationModelChange}
        onSortModelChange={handleSortModelChange}
        pageSizeOptions={getPageSizeOptions(paginationModel.pageSize)}
        paginationMode="server"
        paginationModel={paginationModel}
        rowCount={rowCount}
        rows={rows}
        sortingMode="server"
        sortModel={sortModel}
      />
    </>
  );
};

export default InventoryReceipts;
