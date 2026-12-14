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
import { useEnumFilterOperators } from "@/hooks/useFilterOperators";
import { useFormatMoney } from "@/hooks/useFormatMoney";

import { useRouter } from "@/i18n/navigation";

import { Add, ListAlt } from "@mui/icons-material";
import { Button, Chip, IconButton, Stack, Tooltip } from "@mui/material";
import { styled } from "@mui/material/styles";
import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";
import { useGridApiRef } from "@mui/x-data-grid";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { purchaseOrderStatusValues } from "@/types/api";
import type {
  PurchaseOrderListResponse,
  PurchaseOrderStatus,
  PurchaseOrderSummary,
} from "@/types/inventory";
import type { Organization } from "@/types/organizations";

import { getPurchaseOrderEnumOptions } from "@/utils/enumOptions";
import { fetcher } from "@/utils/fetcher";
import { getHref } from "@/utils/href";
import { getPurchaseOrdersPath } from "@/utils/inventory";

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
  loading?: boolean;
  organization?: Organization;
  page?: number;
  pageSize?: number;
  rowCount?: number;
  rows?: PurchaseOrderSummary[];
  status?: PurchaseOrderStatus;
}

const PurchaseOrders = ({
  canCreate = false,
  loading = false,
  organization,
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
  rowCount: initialRowCount = 0,
  rows: initialRows = [],
  status: initialStatus,
}: PurchaseOrdersProps) => {
  const organizationSlug = organization?.slug ?? "";

  const {
    filterModel,
    handleFilterModelChange,
    handlePaginationModelChange,
    paginationModel,
  } = useDataGridQueryState({
    filterField: initialStatus && "status",
    filterOperator: initialStatus && "is",
    filterValue: initialStatus,
    page,
    pageSize,
  });

  const { setDialog } = useDialogStore((state) => state);

  const enumFilterOperators = useEnumFilterOperators();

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

  const status = purchaseOrderStatusValues.find(
    (value) => value === filterModel.items[0]?.value,
  );

  const {
    data: { data: rows, total: rowCount } = {
      data: initialRows,
      total: initialRowCount,
    },
    isValidating,
  } = useSWR(
    !loading &&
      getPurchaseOrdersPath(organizationSlug, {
        page: paginationModel.page + 1,
        pageSize: paginationModel.pageSize,
        status,
      }),
    (url: string) => fetcher<PurchaseOrderListResponse>(url),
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
      },
      {
        field: "status",
        filterOperators: enumFilterOperators.filter(
          ({ value }) => value === "is",
        ),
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
        filterable: false,
        headerName: tInventory("purchaseOrders.supplierName.label"),
        renderCell: renderEmptyableCell,
      },
      {
        field: "itemCount",
        filterable: false,
        headerName: tInventory("purchaseOrders.itemCount.label"),
        type: "number",
      },
      {
        field: "totalPrice",
        filterable: false,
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
        filterable: false,
        headerName: tInventory("purchaseOrders.submittedAt.label"),
        renderCell: renderEmptyableCell,
        valueFormatter: (value: PurchaseOrderSummary["submittedAt"]) =>
          value ? format.dateTime(new Date(value), "short") : "",
      },
      {
        field: "createdByName",
        filterable: false,
        headerName: tInventory("purchaseOrders.createdByName.label"),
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
        filterable: false,
        headerName: tInventory("purchaseOrders.createdByEmail.label"),
        renderCell: renderEmptyableCell,
      },
      {
        field: "note",
        filterable: false,
        headerName: `${tInventory("purchaseOrders.note.label")} ${tCommon("optional")}`,
        maxWidth: 320,
        renderCell: renderEmptyableCell,
      },
      {
        field: "createdAt",
        filterable: false,
        headerName: tInventory("createdAt"),
        valueFormatter: (value: string) =>
          format.dateTime(new Date(value), "short"),
      },
    ],
    [
      enumFilterOperators,
      enumOptions,
      format,
      formatMoney,
      handleViewItems,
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
        disableColumnSorting
        filterMode="server"
        filterModel={filterModel}
        loading={loading || isValidating}
        onFilterModelChange={handleFilterModelChange}
        onPaginationModelChange={handlePaginationModelChange}
        pageSizeOptions={getPageSizeOptions(paginationModel.pageSize)}
        paginationMode="server"
        paginationModel={paginationModel}
        rowCount={rowCount}
        rows={rows}
        slotProps={{
          ...DATA_GRID_PROPS.slotProps,
          toolbar: { disableQuickFilter: true },
        }}
      />
    </>
  );
};

export default PurchaseOrders;
