"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useCallback, useMemo } from "react";
import useSWR from "swr";

import TransferStatusChip from "../../TransferStatusChip";
import InventoryTransferDialog, {
  INVENTORY_TRANSFER_FORM_ID,
} from "./InventoryTransferDialog";

import DataGrid from "@/components/DataGrid";
import { renderEmptyableCell } from "@/components/EmptyCell";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";
import { DEFAULT_PAGE_SIZE, getPageSizeOptions } from "@/constants/pagination";

import { useDataGridQueryState } from "@/hooks/useDataGridQueryState";
import {
  useDateFilterOperators,
  useEnumFilterOperators,
  useNumberFilterOperators,
  useStringFilterOperators,
} from "@/hooks/useFilterOperators";
import { useFormatMoney } from "@/hooks/useFormatMoney";

import { useRouter } from "@/i18n/navigation";

import { Add, ListAlt } from "@mui/icons-material";
import { Button, IconButton, Stack, Tooltip } from "@mui/material";
import { styled } from "@mui/material/styles";
import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";
import { useGridApiRef } from "@mui/x-data-grid";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { FilterOperator, SortDirection } from "@/types/dataGrid";
import type {
  InventoryTransferFilterField,
  InventoryTransferListResponse,
  InventoryTransferSortField,
  InventoryTransferSummary,
} from "@/types/inventory";
import type { Organization } from "@/types/organizations";

import { getDataGridSearchParams } from "@/utils/dataGrid";
import { getInventoryTransferEnumOptions } from "@/utils/enumOptions";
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

interface InventoryTransfersProps {
  canCreate?: boolean;
  canViewPurchasing?: boolean;
  filterField?: InventoryTransferFilterField;
  filterOperator?: FilterOperator;
  filterValue?: string;
  loading?: boolean;
  organization?: Organization;
  page?: number;
  pageSize?: number;
  quickFilterValue?: string;
  rowCount?: number;
  rows?: InventoryTransferSummary[];
  sortBy?: InventoryTransferSortField;
  sortDirection?: SortDirection;
}

const InventoryTransfers = ({
  canCreate = false,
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
}: InventoryTransfersProps) => {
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

  const dateFilterOperators = useDateFilterOperators();
  const enumFilterOperators = useEnumFilterOperators();
  const numberFilterOperators = useNumberFilterOperators();
  const stringFilterOperators = useStringFilterOperators();

  const format = useFormatter();

  const formatMoney = useFormatMoney();

  const router = useRouter();

  const apiRef = useGridApiRef();

  const tCommon = useTranslations("common");
  const tInventory = useTranslations("inventory");

  const enumOptions = useMemo(
    () => getInventoryTransferEnumOptions(tInventory),
    [tInventory],
  );

  const {
    data: { data: rows, total: rowCount } = {
      data: initialRows,
      total: initialRowCount,
    },
    isValidating,
    mutate,
  } = useSWR(
    !loading && [
      `/api/organizations/${organizationSlug}/inventory/transfers`,
      filterModel.items[0]?.field,
      filterModel.items[0]?.operator,
      filterModel.items[0]?.value,
      filterModel.quickFilterValues,
      paginationModel.page,
      paginationModel.pageSize,
      sortModel,
    ],
    async () =>
      fetcher<Omit<InventoryTransferListResponse, "awaitingReceipt">>(
        `/api/organizations/${organizationSlug}/inventory/transfers?${getDataGridSearchParams(paginationModel, filterModel, sortModel)}`,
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

  const handleCreateTransfer = () =>
    setDialog({
      content: (
        <InventoryTransferDialog
          mutate={mutate}
          organizationSlug={organizationSlug}
        />
      ),
      formId: INVENTORY_TRANSFER_FORM_ID,
      maxWidth: "md",
      open: true,
      title: tInventory("transfers.actions.create.title"),
    });

  const handleViewItems = useCallback(
    ({ id }: InventoryTransferSummary) =>
      router.push(
        getHref(`/inventory/transfers/${id}`, {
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
        headerName: tInventory("transfers.actions.label"),
        renderCell: ({
          row,
        }: GridRenderCellParams<InventoryTransferSummary>) => (
          <ActionsStack direction="row">
            <Tooltip title={tInventory("transfers.actions.viewItems.title")}>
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
        field: "direction",
        filterOperators: enumFilterOperators,
        headerName: tInventory("transfers.direction.label"),
        type: "singleSelect",
        valueOptions: enumOptions.direction,
      },
      {
        field: "storeName",
        filterOperators: stringFilterOperators,
        headerName: tInventory("transfers.storeName.label"),
      },
      {
        field: "status",
        filterOperators: enumFilterOperators,
        headerName: tInventory("transfers.status.label"),
        renderCell: ({
          row: { direction, status },
        }: GridRenderCellParams<InventoryTransferSummary>) => (
          <TransferStatusChip direction={direction} status={status} />
        ),
        type: "singleSelect",
        valueOptions: enumOptions.status,
      },
      {
        field: "itemCount",
        filterOperators: numberFilterOperators,
        headerName: tInventory("transfers.itemCount.label"),
        type: "number",
      },
      ...(canViewPurchasing
        ? [
            {
              field: "totalCost",
              filterOperators: numberFilterOperators,
              headerName: tInventory("transfers.totalCost.label"),
              type: "number" as const,
              valueFormatter: (value: InventoryTransferSummary["totalCost"]) =>
                value == null
                  ? tInventory("transfers.totalCost.unavailable")
                  : formatMoney(Number(value), currency, {
                      maximumFractionDigits: 2,
                    }),
            },
          ]
        : []),
      {
        field: "sentAt",
        filterOperators: dateFilterOperators,
        headerName: tInventory("transfers.sentAt.label"),
        valueFormatter: (value: string) =>
          format.dateTime(new Date(value), "short"),
      },
      {
        field: "receivedAt",
        filterOperators: dateFilterOperators,
        headerName: tInventory("transfers.receivedAt.label"),
        renderCell: renderEmptyableCell,
        valueFormatter: (value: InventoryTransferSummary["receivedAt"]) =>
          value ? format.dateTime(new Date(value), "short") : "",
      },
      {
        field: "note",
        filterOperators: stringFilterOperators,
        headerName: `${tInventory("transfers.note.label")} ${tCommon("optional")}`,
        maxWidth: 320,
        renderCell: renderEmptyableCell,
      },
    ],
    [
      canViewPurchasing,
      currency,
      dateFilterOperators,
      enumFilterOperators,
      enumOptions,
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
            onClick={handleCreateTransfer}
            size="small"
            startIcon={<Add />}
            variant="contained"
          >
            {tInventory("transfers.actions.create.title")}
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

export default InventoryTransfers;
