"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useMemo } from "react";
import useSWR from "swr";

import { useAuditLogAction } from "@/components/AuditLogButton";
import DataGrid from "@/components/DataGrid";
import EmptyCell, { renderEmptyableCell } from "@/components/EmptyCell";
import PrintJobChip from "@/components/PrintJobChip";
import RowActions, { type RowAction } from "@/components/RowActions";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";
import { MODE_COLORS } from "@/constants/orderMode";
import { INVOICE_STATUS_COLORS, STATUS_COLORS } from "@/constants/orders";
import { DEFAULT_PAGE_SIZE, getPageSizeOptions } from "@/constants/pagination";

import { useCsvDownload } from "@/hooks/useCsvDownload";
import { useDataGridQueryState } from "@/hooks/useDataGridQueryState";
import {
  useDateFilterOperators,
  useEnumFilterOperators,
  useNumberFilterOperators,
  useStringFilterOperators,
} from "@/hooks/useFilterOperators";
import { useFormatMoney } from "@/hooks/useFormatMoney";
import {
  canCancelInvoicePrint,
  canIssueInvoice,
  canPrintInvoice,
  canResetInvoicePrint,
  canResolveInvoicePrint,
  canVoidInvoice,
  useOrderActions,
  usePrintDetailBlocker,
  usePrintInvoiceBlocker,
} from "@/hooks/useOrderActions";

import {
  Block,
  Cancel,
  CancelScheduleSend,
  CurrencyExchange,
  Edit,
  FactCheck,
  ListAlt,
  Print,
  Receipt,
  ReceiptLong,
  Redo,
  RestartAlt,
  type SvgIconComponent,
  Undo,
} from "@mui/icons-material";
import { Chip, Stack } from "@mui/material";
import { styled } from "@mui/material/styles";
import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";
import { useGridApiRef } from "@mui/x-data-grid";

import type { FilterOperator, SortDirection } from "@/types/dataGrid";
import type {
  AdminOrderListItemResponse,
  AdminOrderListResponse,
  AdminOrderResponse,
  OrderFilterField,
  OrderSortField,
  OrderTransition,
} from "@/types/orders";
import type { Organization } from "@/types/organizations";

import {
  getDataGridFilterSortParams,
  getDataGridSearchParams,
} from "@/utils/dataGrid";
import { getOrderEnumOptions } from "@/utils/enumOptions";
import { fetcher } from "@/utils/fetcher";

const StyledStack = styled(Stack)(({ theme }) => ({
  height: "100%",
  alignItems: "center",
  gap: theme.spacing(0.5),
}));

const DIRECTION_ICONS: Record<OrderTransition["direction"], SvgIconComponent> =
  {
    advance: Redo,
    cancel: Cancel,
    revert: Undo,
  };

const TRANSITION_SLOTS: OrderTransition["direction"][][] = [
  ["revert", "cancel"],
  ["advance"],
];

interface OrdersProps {
  canCreateRefund?: boolean;
  canExportOrders?: boolean;
  canViewAuditLog?: boolean;
  canVoidInvoices?: boolean;
  filterField?: OrderFilterField;
  filterOperator?: FilterOperator;
  filterValue?: string;
  loading?: boolean;
  organization?: Organization;
  page?: number;
  pageSize?: number;
  quickFilterValue?: string;
  rowCount?: number;
  rows?: AdminOrderListItemResponse[];
  sortBy?: OrderSortField;
  sortDirection?: SortDirection;
}

const Orders = ({
  canCreateRefund = false,
  canExportOrders = false,
  canViewAuditLog = false,
  canVoidInvoices = false,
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
}: OrdersProps) => {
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

  const format = useFormatter();

  const formatMoney = useFormatMoney();

  const auditLogAction = useAuditLogAction();

  const apiRef = useGridApiRef();

  const tOrder = useTranslations("order");
  const tOrders = useTranslations("orders");

  const enumOptions = useMemo(
    () => getOrderEnumOptions(tOrder, tOrders),
    [tOrder, tOrders],
  );

  const { download, downloading } = useCsvDownload();

  const {
    data: { data: rows, total: rowCount } = {
      data: initialRows,
      total: initialRowCount,
    },
    isValidating,
    mutate,
  } = useSWR(
    !loading && [
      `/api/organizations/${organizationSlug}/orders`,
      filterModel.items[0]?.field,
      filterModel.items[0]?.operator,
      filterModel.items[0]?.value,
      filterModel.quickFilterValues,
      paginationModel.page,
      paginationModel.pageSize,
      sortModel,
    ],
    async () =>
      fetcher<AdminOrderListResponse>(
        `/api/organizations/${organizationSlug}/orders?${getDataGridSearchParams(
          paginationModel,
          filterModel,
          sortModel,
          enumOptions,
        )}`,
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

  const stringFilterOperators = useStringFilterOperators();
  const enumFilterOperators = useEnumFilterOperators();
  const dateFilterOperators = useDateFilterOperators();
  const numberFilterOperators = useNumberFilterOperators();

  const {
    handleCancelInvoicePrint,
    handleConfirmIssueInvoice,
    handleConfirmPrintInvoice,
    handleConfirmResetInvoicePrint,
    handleConfirmStatusAction,
    handleConfirmVoidInvoice,
    handlePrintDetail,
    handleRefund,
    handleResolveInvoicePrint,
    handleUpdateCustomer,
    handleViewOrder,
    pendingDetailPrintOrderIds,
    pendingInvoicePrintOrderIds,
  } = useOrderActions(organizationSlug, mutate);

  const { blockedBy: printInvoiceBlockedBy, tooltip: printInvoiceTooltip } =
    usePrintInvoiceBlocker(organizationSlug);

  const printDetailBlockedReason = usePrintDetailBlocker(organizationSlug);

  const hasPrintableDetail = useMemo(
    () => rows.some(({ detailPrintable }) => detailPrintable),
    [rows],
  );

  const hasPendingInvoice = useMemo(() => rows.some(canIssueInvoice), [rows]);

  const hasPrintableInvoice = useMemo(() => rows.some(canPrintInvoice), [rows]);

  const hasUnresolvedInvoicePrint = useMemo(
    () => rows.some(canResolveInvoicePrint),
    [rows],
  );

  const hasCancellableInvoicePrint = useMemo(
    () => rows.some(canCancelInvoicePrint),
    [rows],
  );

  const hasResettableInvoicePrint = useMemo(
    () => rows.some(canResetInvoicePrint),
    [rows],
  );

  const hasVoidableInvoice = useMemo(
    () => canVoidInvoices && rows.some(canVoidInvoice),
    [canVoidInvoices, rows],
  );

  const hasRefundable = useMemo(
    () => canCreateRefund && rows.some(({ refundable }) => refundable),
    [canCreateRefund, rows],
  );

  const hasTransitions = useMemo(
    () => rows.some(({ availableTransitions }) => availableTransitions.length),
    [rows],
  );

  const columns = useMemo<GridColDef[]>(
    () => [
      {
        disableColumnMenu: true,
        disableExport: true,
        field: "actions",
        filterable: false,
        headerName: tOrders("actions.label"),
        renderCell: ({ row }: GridRenderCellParams<AdminOrderResponse>) => (
          <RowActions
            actions={[
              {
                icon: ReceiptLong,
                label: tOrders("actions.viewOrder.title"),
                onClick: () => handleViewOrder(row),
              },
              {
                icon: Edit,
                label: tOrders("actions.updateCustomer.title"),
                onClick: () => handleUpdateCustomer(row),
              },
              canViewAuditLog && auditLogAction(row.id),
              hasPendingInvoice && {
                icon: Receipt,
                label: tOrders("actions.issueInvoice.title"),
                onClick: () => handleConfirmIssueInvoice(row),
                visible: canIssueInvoice(row),
              },
              hasPrintableInvoice && {
                disabledReason: printInvoiceBlockedBy(row)
                  ? printInvoiceTooltip(row)
                  : undefined,
                icon: Print,
                label: printInvoiceTooltip(row),
                loading: pendingInvoicePrintOrderIds.has(row.id),
                onClick: () => handleConfirmPrintInvoice(row),
                visible: canPrintInvoice(row),
              },
              hasPrintableDetail && {
                disabledReason: printDetailBlockedReason ?? undefined,
                icon: ListAlt,
                label: tOrders("actions.printDetail.title"),
                loading: pendingDetailPrintOrderIds.has(row.id),
                onClick: () => void handlePrintDetail(row),
                visible: row.detailPrintable,
              },
              hasUnresolvedInvoicePrint && {
                color: "error",
                icon: FactCheck,
                label: tOrders("actions.resolveInvoicePrint.title"),
                onClick: () => handleResolveInvoicePrint(row),
                visible: canResolveInvoicePrint(row),
              },
              hasCancellableInvoicePrint && {
                icon: CancelScheduleSend,
                label: tOrders("actions.cancelInvoicePrint.title"),
                loading: pendingInvoicePrintOrderIds.has(row.id),
                onClick: () => void handleCancelInvoicePrint(row),
                visible: canCancelInvoicePrint(row),
              },
              hasResettableInvoicePrint && {
                icon: RestartAlt,
                label: tOrders("actions.resetInvoicePrint.title"),
                onClick: () => handleConfirmResetInvoicePrint(row),
                visible: canResetInvoicePrint(row),
              },
              hasVoidableInvoice && {
                icon: Block,
                label: tOrders("actions.voidInvoice.title"),
                onClick: () => handleConfirmVoidInvoice(row),
                visible: canVoidInvoice(row),
              },
              hasRefundable && {
                icon: CurrencyExchange,
                label: tOrders("actions.refund.title"),
                onClick: () => handleRefund(row),
                visible: row.refundable,
              },
              ...(hasTransitions
                ? TRANSITION_SLOTS.map((directions): RowAction => {
                    const transition = row.availableTransitions.find(
                      ({ direction }) => directions.includes(direction),
                    );
                    const direction = transition?.direction || directions[0];

                    return {
                      color:
                        direction === "cancel"
                          ? "error"
                          : transition && STATUS_COLORS[transition.toStatus],
                      icon: DIRECTION_ICONS[direction],
                      label: transition
                        ? tOrders.markup(
                            `actions.updateStatus.title.${transition.direction}`,
                            {
                              status: tOrders(`status.${transition.toStatus}`),
                              statusText: (chunks) => chunks,
                            },
                          )
                        : "",
                      onClick: () => {
                        if (transition)
                          handleConfirmStatusAction(row, transition);
                      },
                      visible: !!transition,
                    };
                  })
                : []),
            ]}
          />
        ),
        resizable: false,
        sortable: false,
      },
      {
        field: "orderNumber",
        filterOperators: stringFilterOperators,
        headerName: tOrders("orderNumber"),
      },
      {
        field: "createdAt",
        filterOperators: dateFilterOperators,
        headerName: tOrders("createdAt"),
        valueFormatter: (value: string) =>
          format.dateTime(new Date(value), "short"),
      },
      {
        field: "orderStatus",
        filterOperators: enumFilterOperators,
        headerName: tOrders("orderStatus"),
        renderCell: ({ row }: GridRenderCellParams<AdminOrderResponse>) => (
          <Chip
            color={STATUS_COLORS[row.orderStatus]}
            label={tOrders(`status.${row.orderStatus}`)}
            size="small"
            variant="outlined"
          />
        ),
        type: "singleSelect",
        valueOptions: enumOptions.orderStatus,
      },
      {
        field: "customerName",
        filterOperators: stringFilterOperators,
        headerName: tOrders("customerName"),
        renderCell: renderEmptyableCell,
        valueGetter: (_value: unknown, row: AdminOrderResponse) =>
          row.customer.name,
      },
      {
        field: "customerTelephone",
        filterOperators: stringFilterOperators,
        headerName: tOrders("customerTelephone"),
        renderCell: renderEmptyableCell,
        valueGetter: (_value: unknown, row: AdminOrderResponse) =>
          row.customer.telephone || "",
      },
      {
        field: "customerEmail",
        filterOperators: stringFilterOperators,
        headerName: tOrders("customerEmail"),
        renderCell: renderEmptyableCell,
        valueGetter: (_value: unknown, row: AdminOrderResponse) =>
          row.customer.email || "",
      },
      {
        field: "mode",
        filterOperators: enumFilterOperators,
        headerName: tOrders("mode"),
        renderCell: ({
          row: { mode },
        }: GridRenderCellParams<AdminOrderResponse>) => (
          <Chip
            color={MODE_COLORS[mode]}
            label={tOrder(`mode.${mode}.label`)}
            size="small"
            variant="outlined"
          />
        ),
        type: "singleSelect",
        valueOptions: enumOptions.mode,
      },
      {
        field: "tableNumber",
        filterOperators: numberFilterOperators,
        headerName: tOrders("tableNumber"),
        renderCell: renderEmptyableCell,
      },
      {
        field: "pickupTime",
        filterOperators: dateFilterOperators,
        headerName: tOrders("pickupTime"),
        renderCell: renderEmptyableCell,
        valueFormatter: (value: string | null) =>
          value ? format.dateTime(new Date(value), "short") : "",
      },
      {
        field: "total",
        filterOperators: numberFilterOperators,
        headerName: tOrders("total"),
        valueGetter: (_value: unknown, row: AdminOrderResponse) =>
          formatMoney(Number(row.total), row.items[0]?.priceCurrency),
      },
      {
        field: "refundedAmount",
        filterable: false,
        headerName: tOrders("refundedAmount"),
        renderCell: renderEmptyableCell,
        sortable: false,
        valueGetter: (_value: unknown, row: AdminOrderListItemResponse) =>
          Number(row.refundedAmount) > 0
            ? formatMoney(
                Number(row.refundedAmount),
                row.items[0]?.priceCurrency,
              )
            : "",
      },
      {
        field: "paymentMethod",
        filterOperators: enumFilterOperators,
        headerName: tOrders("paymentMethod"),
        renderCell: renderEmptyableCell,
        type: "singleSelect",
        valueOptions: enumOptions.paymentMethod,
      },
      {
        field: "paymentDate",
        filterOperators: dateFilterOperators,
        headerName: tOrders("paymentDate"),
        renderCell: renderEmptyableCell,
        valueFormatter: (value: string | null) =>
          value ? format.dateTime(new Date(value), "short") : "",
      },
      {
        field: "invoiceStatus",
        filterOperators: enumFilterOperators,
        headerName: tOrders("invoiceStatus"),
        renderCell: ({ row }: GridRenderCellParams<AdminOrderResponse>) =>
          row.invoice ? (
            <StyledStack direction="row">
              <Chip
                color={INVOICE_STATUS_COLORS[row.invoice.status]}
                label={tOrders(`invoiceStatusValue.${row.invoice.status}`)}
                size="small"
                variant="outlined"
              />
              {row.invoice.printJob && (
                <PrintJobChip printJob={row.invoice.printJob} />
              )}
            </StyledStack>
          ) : (
            <EmptyCell />
          ),
        type: "singleSelect",
        valueGetter: (_value: unknown, row: AdminOrderResponse) =>
          row.invoice?.status || "",
        valueOptions: enumOptions.invoiceStatus,
      },
      {
        field: "invoiceType",
        filterOperators: enumFilterOperators,
        headerName: tOrders("invoiceType"),
        renderCell: renderEmptyableCell,
        type: "singleSelect",
        valueGetter: (_value: unknown, row: AdminOrderResponse) =>
          row.invoice?.type || "",
        valueOptions: enumOptions.invoiceType,
      },
      {
        field: "confirmationNumber",
        filterOperators: stringFilterOperators,
        headerName: tOrders("confirmationNumber"),
        renderCell: renderEmptyableCell,
        sortable: false,
      },
    ],
    [
      auditLogAction,
      canViewAuditLog,
      dateFilterOperators,
      enumFilterOperators,
      enumOptions,
      format,
      formatMoney,
      handleConfirmIssueInvoice,
      handleConfirmResetInvoicePrint,
      handleConfirmVoidInvoice,
      handleRefund,
      hasRefundable,
      hasVoidableInvoice,
      handleConfirmStatusAction,
      handleConfirmPrintInvoice,
      handlePrintDetail,
      handleCancelInvoicePrint,
      handleResolveInvoicePrint,
      hasCancellableInvoicePrint,
      pendingDetailPrintOrderIds,
      pendingInvoicePrintOrderIds,
      printDetailBlockedReason,
      printInvoiceBlockedBy,
      printInvoiceTooltip,
      handleUpdateCustomer,
      handleViewOrder,
      hasPendingInvoice,
      hasPrintableDetail,
      hasPrintableInvoice,
      hasResettableInvoicePrint,
      hasTransitions,
      hasUnresolvedInvoicePrint,
      numberFilterOperators,
      stringFilterOperators,
      tOrder,
      tOrders,
    ],
  );

  return (
    <DataGrid
      {...DATA_GRID_PROPS}
      apiRef={apiRef}
      cardFields={[
        "orderNumber",
        "createdAt",
        "orderStatus",
        "customerName",
        "pickupTime",
        "total",
      ]}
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
      slotProps={{
        ...DATA_GRID_PROPS.slotProps,
        toolbar: {
          exportDateField: "createdAt",
          exportingCsv: downloading,
          onExportCsv:
            canExportOrders && organization
              ? (fileName) =>
                  download(
                    `/api/organizations/${organization.slug}/orders/export.csv?${getDataGridFilterSortParams(filterModel, sortModel, enumOptions)}`,
                    fileName,
                  )
              : undefined,
        },
      }}
    />
  );
};

export default Orders;
