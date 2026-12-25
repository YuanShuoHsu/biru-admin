"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useCallback, useMemo } from "react";
import useSWR from "swr";

import PrepaidRefundDialog, {
  PREPAID_REFUND_FORM_ID,
} from "./PrepaidRefundDialog";
import PrepaidTicketsDialog from "./PrepaidTicketsDialog";

import DataGrid from "@/components/DataGrid";
import { renderEmptyableCell } from "@/components/EmptyCell";
import OrderLink from "@/components/OrderLink";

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

import { CurrencyExchange, ListAlt } from "@mui/icons-material";
import {
  Chip,
  type ChipProps,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import {
  type GridColDef,
  type GridRenderCellParams,
  useGridApiRef,
} from "@mui/x-data-grid";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { FilterOperator, SortDirection } from "@/types/dataGrid";
import type { Organization } from "@/types/organizations";
import type {
  PrepaidPurchase,
  PrepaidPurchaseFilterField,
  PrepaidPurchaseListResponse,
  PrepaidPurchaseSortField,
} from "@/types/prepaid";

import { getDataGridSearchParams } from "@/utils/dataGrid";
import { getPrepaidPurchaseEnumOptions } from "@/utils/enumOptions";
import { fetcher } from "@/utils/fetcher";
import { localize } from "@/utils/locale";

const ActionsStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(0.5),
  height: "100%",
}));

const StyledIconButton = styled(IconButton, {
  shouldForwardProp: (prop) => prop !== "visible",
})<{ visible: boolean }>(({ visible }) => ({
  visibility: visible ? "visible" : "hidden",
}));

const ISSUE_STATUS_COLORS = {
  failed: "error",
  issued: "success",
  issuing: "warning",
  refunding: "warning",
  refunded: "default",
} as const satisfies Record<PrepaidPurchase["issueStatus"], ChipProps["color"]>;

interface PrepaidPurchasesProps {
  canRefund?: boolean;
  filterField?: PrepaidPurchaseFilterField;
  filterOperator?: FilterOperator;
  filterValue?: string;
  loading?: boolean;
  organization?: Organization;
  page?: number;
  pageSize?: number;
  quickFilterValue?: string;
  rowCount?: number;
  rows?: PrepaidPurchase[];
  sortBy?: PrepaidPurchaseSortField;
  sortDirection?: SortDirection;
}

const PrepaidPurchases = ({
  canRefund = false,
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
}: PrepaidPurchasesProps) => {
  const organizationId = organization?.id;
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

  const locale = useLocale();

  const apiRef = useGridApiRef();

  const tPrepaid = useTranslations("prepaid");

  const enumOptions = useMemo(
    () => getPrepaidPurchaseEnumOptions(tPrepaid),
    [tPrepaid],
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
      `/api/organizations/${organizationSlug}/prepaid-purchases`,
      filterModel.items[0]?.field,
      filterModel.items[0]?.operator,
      filterModel.items[0]?.value,
      filterModel.quickFilterValues,
      paginationModel.page,
      paginationModel.pageSize,
      sortModel,
    ],
    ([path]) =>
      fetcher<PrepaidPurchaseListResponse>(
        `${path}?${getDataGridSearchParams(paginationModel, filterModel, sortModel, enumOptions)}`,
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

  const handleViewTickets = useCallback(
    ({ orderId }: PrepaidPurchase) =>
      setDialog({
        content: (
          <PrepaidTicketsDialog orderId={orderId} organization={organization} />
        ),
        open: true,
        showConfirm: false,
        title: tPrepaid("purchases.tickets.title"),
      }),
    [organization, setDialog, tPrepaid],
  );

  const handleRefund = useCallback(
    (purchase: PrepaidPurchase) =>
      setDialog({
        content: (
          <PrepaidRefundDialog
            mutate={mutate}
            organizationSlug={organizationSlug}
            purchase={purchase}
          />
        ),
        formId: PREPAID_REFUND_FORM_ID,
        open: true,
        title: tPrepaid("purchases.refund.title"),
      }),
    [mutate, organizationSlug, setDialog, tPrepaid],
  );

  const columns = useMemo<GridColDef[]>(
    () => [
      {
        disableColumnMenu: true,
        disableExport: true,
        field: "actions",
        filterable: false,
        headerName: tPrepaid("actions"),
        renderCell: ({ row }: GridRenderCellParams<PrepaidPurchase>) => (
          <ActionsStack direction="row">
            <Tooltip title={tPrepaid("purchases.tickets.title")}>
              <IconButton onClick={() => handleViewTickets(row)} size="small">
                <ListAlt fontSize="small" />
              </IconButton>
            </Tooltip>
            {canRefund && (
              <Tooltip title={tPrepaid("purchases.refund.title")}>
                <StyledIconButton
                  onClick={() => handleRefund(row)}
                  size="small"
                  visible={row.refundable}
                >
                  <CurrencyExchange fontSize="small" />
                </StyledIconButton>
              </Tooltip>
            )}
          </ActionsStack>
        ),
        resizable: false,
        sortable: false,
      },
      {
        field: "userName",
        filterOperators: stringFilterOperators,
        headerName: tPrepaid("purchases.userName"),
        renderCell: renderEmptyableCell,
      },
      {
        field: "userEmail",
        filterOperators: stringFilterOperators,
        headerName: tPrepaid("purchases.userEmail"),
        renderCell: renderEmptyableCell,
      },
      {
        field: "planName",
        filterOperators: stringFilterOperators,
        headerName: tPrepaid("purchases.planName"),
        sortable: false,
        valueGetter: (value: PrepaidPurchase["planName"]) =>
          localize(value, locale),
      },
      {
        field: "usableQuantity",
        filterOperators: numberFilterOperators,
        headerName: tPrepaid("purchases.usableQuantity"),
        type: "number",
      },
      {
        field: "reservedQuantity",
        filterable: false,
        headerName: tPrepaid("purchases.reservedQuantity"),
        sortable: false,
        type: "number",
      },
      {
        field: "soldQuantity",
        filterOperators: numberFilterOperators,
        headerName: tPrepaid("purchases.soldQuantity"),
        type: "number",
      },
      {
        field: "giftQuantity",
        filterable: false,
        headerName: tPrepaid("purchases.giftQuantity"),
        sortable: false,
        type: "number",
      },
      {
        field: "unitPrice",
        filterable: false,
        headerName: tPrepaid("unitPrice"),
        sortable: false,
        type: "number",
        valueFormatter: (value: number) => formatMoney(value, null),
        valueGetter: (value: string) => Number(value),
      },
      {
        field: "issueStatus",
        filterOperators: enumFilterOperators,
        headerName: tPrepaid("purchases.issueStatus.label"),
        renderCell: ({
          row: { issueError, issueStatus },
        }: GridRenderCellParams<PrepaidPurchase>) => (
          <Tooltip title={issueError}>
            <Chip
              color={ISSUE_STATUS_COLORS[issueStatus]}
              label={tPrepaid(`purchases.issueStatus.${issueStatus}`)}
              size="small"
              variant="outlined"
            />
          </Tooltip>
        ),
        sortable: false,
        type: "singleSelect",
        valueOptions: enumOptions.issueStatus,
      },
      {
        field: "purchasedAt",
        filterOperators: dateFilterOperators,
        headerName: tPrepaid("purchases.purchasedAt"),
        valueFormatter: (value: string) =>
          format.dateTime(new Date(value), "short"),
      },
      {
        field: "organizationName",
        filterable: false,
        headerName: tPrepaid("purchases.organizationName"),
        sortable: false,
      },
      {
        field: "confirmationNumber",
        filterOperators: stringFilterOperators,
        headerName: tPrepaid("purchases.confirmationNumber"),
        renderCell: ({ row, value }: GridRenderCellParams<PrepaidPurchase>) =>
          value && row.organizationId === organizationId ? (
            <OrderLink
              confirmationNumber={value}
              organizationSlug={organizationSlug}
            />
          ) : (
            value
          ),
      },
      {
        field: "escrowExpiresOn",
        filterable: false,
        headerName: tPrepaid("purchases.escrowExpiresOn"),
        renderCell: renderEmptyableCell,
        sortable: false,
        valueFormatter: (value: string | null) =>
          value ? format.dateTime(new Date(value), "date") : "",
      },
    ],
    [
      canRefund,
      dateFilterOperators,
      enumFilterOperators,
      enumOptions,
      format,
      formatMoney,
      handleRefund,
      handleViewTickets,
      locale,
      numberFilterOperators,
      organizationId,
      organizationSlug,
      stringFilterOperators,
      tPrepaid,
    ],
  );

  return (
    <>
      <Typography color="textSecondary" variant="body2">
        {tPrepaid("purchases.description")}
      </Typography>
      <DataGrid
        {...DATA_GRID_PROPS}
        apiRef={apiRef}
        columns={columns}
        filterMode="server"
        filterModel={filterModel}
        getRowId={({ orderId }) => orderId}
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

export default PrepaidPurchases;
