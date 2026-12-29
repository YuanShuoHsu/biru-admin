"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useMemo } from "react";
import useSWR from "swr";

import AuditLogButton from "@/components/AuditLogButton";
import DataGrid from "@/components/DataGrid";
import EmptyCell, { renderEmptyableCell } from "@/components/EmptyCell";
import PrintJobChip from "@/components/PrintJobChip";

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
import { Chip, IconButton, Stack, Tooltip } from "@mui/material";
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

const StyledIconButton = styled(IconButton, {
  shouldForwardProp: (prop) => prop !== "visible",
})<{ visible: boolean }>(({ visible }) => ({
  visibility: visible ? "visible" : "hidden",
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
          <StyledStack direction="row">
            <Tooltip title={tOrders("actions.viewOrder.title")}>
              <IconButton
                onClick={(event) => {
                  event.stopPropagation();

                  handleViewOrder(row);
                }}
                size="small"
              >
                <ReceiptLong fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title={tOrders("actions.updateCustomer.title")}>
              <IconButton
                onClick={(event) => {
                  event.stopPropagation();

                  handleUpdateCustomer(row);
                }}
                size="small"
              >
                <Edit fontSize="small" />
              </IconButton>
            </Tooltip>
            {canViewAuditLog && <AuditLogButton resourceId={row.id} />}
            {hasPendingInvoice && (
              <Tooltip title={tOrders("actions.issueInvoice.title")}>
                <StyledIconButton
                  onClick={(event) => {
                    event.stopPropagation();

                    if (canIssueInvoice(row)) handleConfirmIssueInvoice(row);
                  }}
                  size="small"
                  visible={canIssueInvoice(row)}
                >
                  <Receipt fontSize="small" />
                </StyledIconButton>
              </Tooltip>
            )}
            {hasPrintableInvoice && (
              <Tooltip title={printInvoiceTooltip(row)}>
                <span>
                  <StyledIconButton
                    disabled={!!printInvoiceBlockedBy(row)}
                    loading={pendingInvoicePrintOrderIds.has(row.id)}
                    onClick={(event) => {
                      event.stopPropagation();

                      if (canPrintInvoice(row)) handleConfirmPrintInvoice(row);
                    }}
                    size="small"
                    visible={canPrintInvoice(row)}
                  >
                    <Print fontSize="small" />
                  </StyledIconButton>
                </span>
              </Tooltip>
            )}
            {hasPrintableDetail && (
              <Tooltip
                title={
                  printDetailBlockedReason ??
                  tOrders("actions.printDetail.title")
                }
              >
                <span>
                  <StyledIconButton
                    disabled={!!printDetailBlockedReason}
                    loading={pendingDetailPrintOrderIds.has(row.id)}
                    onClick={(event) => {
                      event.stopPropagation();

                      if (row.detailPrintable) void handlePrintDetail(row);
                    }}
                    size="small"
                    visible={row.detailPrintable}
                  >
                    <ListAlt fontSize="small" />
                  </StyledIconButton>
                </span>
              </Tooltip>
            )}
            {hasUnresolvedInvoicePrint && (
              <Tooltip title={tOrders("actions.resolveInvoicePrint.title")}>
                <StyledIconButton
                  color="error"
                  onClick={(event) => {
                    event.stopPropagation();

                    if (canResolveInvoicePrint(row))
                      handleResolveInvoicePrint(row);
                  }}
                  size="small"
                  visible={canResolveInvoicePrint(row)}
                >
                  <FactCheck fontSize="small" />
                </StyledIconButton>
              </Tooltip>
            )}
            {hasCancellableInvoicePrint && (
              <Tooltip title={tOrders("actions.cancelInvoicePrint.title")}>
                <StyledIconButton
                  onClick={(event) => {
                    event.stopPropagation();

                    if (canCancelInvoicePrint(row))
                      void handleCancelInvoicePrint(row);
                  }}
                  loading={pendingInvoicePrintOrderIds.has(row.id)}
                  size="small"
                  visible={canCancelInvoicePrint(row)}
                >
                  <CancelScheduleSend fontSize="small" />
                </StyledIconButton>
              </Tooltip>
            )}
            {hasResettableInvoicePrint && (
              <Tooltip title={tOrders("actions.resetInvoicePrint.title")}>
                <StyledIconButton
                  onClick={(event) => {
                    event.stopPropagation();

                    if (canResetInvoicePrint(row))
                      handleConfirmResetInvoicePrint(row);
                  }}
                  size="small"
                  visible={canResetInvoicePrint(row)}
                >
                  <RestartAlt fontSize="small" />
                </StyledIconButton>
              </Tooltip>
            )}
            {hasVoidableInvoice && (
              <Tooltip title={tOrders("actions.voidInvoice.title")}>
                <StyledIconButton
                  onClick={(event) => {
                    event.stopPropagation();

                    if (canVoidInvoice(row)) handleConfirmVoidInvoice(row);
                  }}
                  size="small"
                  visible={canVoidInvoice(row)}
                >
                  <Block fontSize="small" />
                </StyledIconButton>
              </Tooltip>
            )}
            {hasRefundable && (
              <Tooltip title={tOrders("actions.refund.title")}>
                <StyledIconButton
                  onClick={(event) => {
                    event.stopPropagation();

                    if (row.refundable) handleRefund(row);
                  }}
                  size="small"
                  visible={row.refundable}
                >
                  <CurrencyExchange fontSize="small" />
                </StyledIconButton>
              </Tooltip>
            )}
            {hasTransitions &&
              TRANSITION_SLOTS.map((directions) => {
                const transition = row.availableTransitions.find(
                  ({ direction }) => directions.includes(direction),
                );
                const direction = transition?.direction || directions[0];
                const Icon = DIRECTION_ICONS[direction];
                const color =
                  direction === "cancel"
                    ? "error"
                    : transition && STATUS_COLORS[transition.toStatus];

                return (
                  <Tooltip
                    key={directions[0]}
                    title={
                      transition
                        ? tOrders.markup(
                            `actions.updateStatus.title.${transition.direction}`,
                            {
                              status: tOrders(`status.${transition.toStatus}`),
                              statusText: (chunks) => chunks,
                            },
                          )
                        : ""
                    }
                  >
                    <StyledIconButton
                      color={color}
                      onClick={(event) => {
                        event.stopPropagation();

                        if (transition)
                          handleConfirmStatusAction(row, transition);
                      }}
                      size="small"
                      visible={!!transition}
                    >
                      <Icon fontSize="small" />
                    </StyledIconButton>
                  </Tooltip>
                );
              })}
          </StyledStack>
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
          row: { isTrial, mode },
        }: GridRenderCellParams<AdminOrderResponse>) => (
          <StyledStack direction="row">
            <Chip
              color={MODE_COLORS[mode]}
              label={tOrder(`mode.${mode}.label`)}
              size="small"
              variant="outlined"
            />
            {isTrial && (
              <Chip color="warning" label={tOrders("trial")} size="small" />
            )}
          </StyledStack>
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
