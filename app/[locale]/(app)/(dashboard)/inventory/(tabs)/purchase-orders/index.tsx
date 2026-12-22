"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useCallback, useMemo } from "react";
import useSWR from "swr";

import PurchaseOrderDialog from "@/app/[locale]/(app)/(dashboard)/inventory/PurchaseOrderDialog";

import DataGrid from "@/components/DataGrid";
import { renderEmptyableCell } from "@/components/EmptyCell";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";
import { PURCHASE_ORDER_STATUS_COLORS } from "@/constants/inventory";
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
import { Button, Chip, IconButton, Stack, Tooltip } from "@mui/material";
import { styled } from "@mui/material/styles";
import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";
import { useGridApiRef } from "@mui/x-data-grid";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { FilterOperator, SortDirection } from "@/types/dataGrid";
import type {
  PurchaseOrderFilterField,
  PurchaseOrderListResponse,
  PurchaseOrderSortField,
  PurchaseOrderSummary,
} from "@/types/inventory";
import type { Organization } from "@/types/organizations";

import { getDataGridSearchParams } from "@/utils/dataGrid";
import { getPurchaseOrderEnumOptions } from "@/utils/enumOptions";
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

interface PurchaseOrdersProps {
  canCreate?: boolean;
  filterField?: PurchaseOrderFilterField;
  filterOperator?: FilterOperator;
  filterValue?: string;
  loading?: boolean;
  organization?: Organization;
  page?: number;
  pageSize?: number;
  quickFilterValue?: string;
  rowCount?: number;
  rows?: PurchaseOrderSummary[];
  sortBy?: PurchaseOrderSortField;
  sortDirection?: SortDirection;
}

const PurchaseOrders = ({
  canCreate = false,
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
}: PurchaseOrdersProps) => {
  const organizationSlug = organization?.slug ?? "";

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
    () => getPurchaseOrderEnumOptions(tInventory),
    [tInventory],
  );

  const {
    data: { data: rows, total: rowCount } = {
      data: initialRows,
      total: initialRowCount,
    },
    isValidating,
  } = useSWR(
    !loading && [
      `/api/organizations/${organizationSlug}/inventory/purchase-orders`,
      filterModel.items[0]?.field,
      filterModel.items[0]?.operator,
      filterModel.items[0]?.value,
      filterModel.quickFilterValues,
      paginationModel.page,
      paginationModel.pageSize,
      sortModel,
    ],
    async () =>
      fetcher<PurchaseOrderListResponse>(
        `/api/organizations/${organizationSlug}/inventory/purchase-orders?${getDataGridSearchParams(paginationModel, filterModel, sortModel, enumOptions)}`,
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

  const handleViewItems = useCallback(
    ({ id }: Pick<PurchaseOrderSummary, "id">) =>
      router.push(
        getHref(`/inventory/purchase-orders/${id}`, {
          organization: organizationSlug,
        }),
      ),
    [organizationSlug, router],
  );

  const handleCreate = () =>
    setDialog({
      content: (
        <PurchaseOrderDialog
          onSaved={handleViewItems}
          organizationSlug={organizationSlug}
        />
      ),
      formId: "purchase-order-form",
      open: true,
      title: tInventory("purchaseOrders.actions.create.title"),
    });

  const columns = useMemo<GridColDef[]>(
    () => [
      {
        disableColumnMenu: true,
        disableExport: true,
        field: "actions",
        filterable: false,
        headerName: tInventory("purchaseOrders.actions.label"),
        renderCell: ({ row }: GridRenderCellParams<PurchaseOrderSummary>) => (
          <ActionsStack direction="row">
            <Tooltip
              title={tInventory("purchaseOrders.actions.viewItems.title")}
            >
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
        field: "status",
        filterOperators: enumFilterOperators,
        headerName: tInventory("purchaseOrders.status.label"),
        renderCell: ({ row }: GridRenderCellParams<PurchaseOrderSummary>) => (
          <Chip
            color={PURCHASE_ORDER_STATUS_COLORS[row.status]}
            label={tInventory(`purchaseOrders.status.options.${row.status}`)}
            size="small"
          />
        ),
        type: "singleSelect",
        valueOptions: enumOptions.status,
      },
      {
        field: "supplierName",
        filterOperators: stringFilterOperators,
        headerName: tInventory("purchaseOrders.supplierName.label"),
        renderCell: renderEmptyableCell,
      },
      {
        field: "itemCount",
        filterOperators: numberFilterOperators,
        headerName: tInventory("purchaseOrders.itemCount.label"),
        type: "number",
      },
      {
        field: "totalPrice",
        filterOperators: numberFilterOperators,
        headerName: tInventory("purchaseOrders.totalPrice.label"),
        type: "number",
        valueFormatter: (
          value: PurchaseOrderSummary["totalPrice"],
          row: PurchaseOrderSummary,
        ) =>
          value == null
            ? tInventory("purchaseOrders.totalPrice.unavailable")
            : formatMoney(Number(value), row.priceCurrency, {
                maximumFractionDigits: 2,
              }),
      },
      {
        field: "submittedAt",
        filterOperators: dateFilterOperators,
        headerName: tInventory("purchaseOrders.submittedAt.label"),
        renderCell: renderEmptyableCell,
        valueFormatter: (value: PurchaseOrderSummary["submittedAt"]) =>
          value ? format.dateTime(new Date(value), "short") : "",
      },
      {
        field: "createdByName",
        filterable: false,
        headerName: tInventory("purchaseOrders.createdByName.label"),
        sortable: false,
        valueGetter: (
          value: PurchaseOrderSummary["createdByName"],
          row: PurchaseOrderSummary,
        ) =>
          row.source === "auto"
            ? tInventory("purchaseOrders.createdByName.auto")
            : (value ?? tCommon("deletedAccount")),
      },
      {
        field: "createdByEmail",
        filterOperators: stringFilterOperators,
        headerName: tInventory("purchaseOrders.createdByEmail.label"),
        renderCell: renderEmptyableCell,
      },
      {
        field: "note",
        filterOperators: stringFilterOperators,
        headerName: `${tInventory("purchaseOrders.note.label")} ${tCommon("optional")}`,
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
            onClick={handleCreate}
            size="small"
            startIcon={<Add />}
            variant="contained"
          >
            {tInventory("purchaseOrders.actions.create.title")}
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

export default PurchaseOrders;
