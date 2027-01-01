"use client";

import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useCallback, useMemo } from "react";
import useSWR from "swr";

import ReplyDialog, { REPLY_FORM_ID } from "./ReplyDialog";

import DataGrid from "@/components/DataGrid";
import EmptyCell, { renderEmptyableCell } from "@/components/EmptyCell";
import OrderLink from "@/components/OrderLink";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";
import { DEFAULT_PAGE_SIZE, getPageSizeOptions } from "@/constants/pagination";

import { useDataGridQueryState } from "@/hooks/useDataGridQueryState";
import {
  useBooleanFilterOperators,
  useDateFilterOperators,
  useNumberFilterOperators,
} from "@/hooks/useFilterOperators";

import { Delete, Edit, Reply, ThumbDown, ThumbUp } from "@mui/icons-material";
import {
  Chip,
  DialogContentText,
  IconButton,
  Rating,
  Stack,
  Tooltip,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";
import { useGridApiRef } from "@mui/x-data-grid";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { FilterOperator, SortDirection } from "@/types/dataGrid";
import type {
  StoreOrderReview,
  StoreOrderReviewFilterField,
  StoreOrderReviewListResponse,
  StoreOrderReviewSortField,
} from "@/types/orders";
import type { Organization } from "@/types/organizations";

import { getDataGridSearchParams } from "@/utils/dataGrid";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

const CellStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(0.5),
  height: "100%",
}));

const StyledIconButton = styled(IconButton, {
  shouldForwardProp: (prop) => prop !== "visible",
})<{ visible: boolean }>(({ visible }) => ({
  visibility: visible ? "visible" : "hidden",
}));

interface OrderReviewsProps {
  canReply?: boolean;
  filterField?: StoreOrderReviewFilterField;
  filterOperator?: FilterOperator;
  filterValue?: string;
  loading?: boolean;
  organization?: Organization;
  page?: number;
  pageSize?: number;
  quickFilterValue?: string;
  rowCount?: number;
  rows?: StoreOrderReview[];
  sortBy?: StoreOrderReviewSortField;
  sortDirection?: SortDirection;
}

const OrderReviews = ({
  canReply = false,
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
}: OrderReviewsProps) => {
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

  const booleanFilterOperators = useBooleanFilterOperators();
  const dateFilterOperators = useDateFilterOperators();
  const numberFilterOperators = useNumberFilterOperators();

  const format = useFormatter();

  const apiRef = useGridApiRef();

  const tCommon = useTranslations("common");
  const tOrders = useTranslations("orders");

  const {
    data: { data: rows, total: rowCount } = {
      data: initialRows,
      total: initialRowCount,
    },
    isValidating,
    mutate,
  } = useSWR(
    !loading && [
      `/api/organizations/${organizationSlug}/reviews`,
      filterModel.items[0]?.field,
      filterModel.items[0]?.operator,
      filterModel.items[0]?.value,
      filterModel.quickFilterValues,
      paginationModel.page,
      paginationModel.pageSize,
      sortModel,
    ],
    ([path]) =>
      fetcher<StoreOrderReviewListResponse>(
        `${path}?${getDataGridSearchParams(paginationModel, filterModel, sortModel)}`,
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

  const handleReply = useCallback(
    (review: StoreOrderReview) =>
      setDialog({
        content: (
          <ReplyDialog
            mutate={mutate}
            organizationSlug={organizationSlug}
            review={review}
          />
        ),
        formId: REPLY_FORM_ID,
        open: true,
        title: tCommon("titleWithTarget", {
          target: tOrders("attention.orderLabel", {
            orderNumber: review.orderNumber,
          }),
          title: tOrders(
            review.reply
              ? "reviews.actions.editReply.title"
              : "reviews.actions.reply.title",
          ),
        }),
      }),
    [mutate, organizationSlug, setDialog, tCommon, tOrders],
  );

  const handleDeleteReply = useCallback(
    ({ id, orderNumber }: StoreOrderReview) =>
      setDialog({
        content: (
          <DialogContentText>
            {tOrders.rich("reviews.actions.deleteReply.confirm", {
              bold: (chunks) => <strong>{chunks}</strong>,
              orderNumber,
            })}
          </DialogContentText>
        ),
        onConfirm: async () => {
          try {
            await fetcher(
              `/api/organizations/${organizationSlug}/reviews/${id}/reply`,
              { method: "DELETE" },
            );

            enqueueSnackbar(
              tOrders("reviews.actions.deleteReply.success", { orderNumber }),
              { variant: "success" },
            );
          } catch (error) {
            enqueueSnackbar(getErrorMessage(error), { variant: "error" });
          }

          mutate();
        },
        open: true,
        title: tOrders("reviews.actions.deleteReply.title"),
      }),
    [mutate, organizationSlug, setDialog, tOrders],
  );

  const columns = useMemo<GridColDef[]>(
    () => [
      ...(canReply
        ? [
            {
              disableColumnMenu: true,
              disableExport: true,
              field: "actions",
              filterable: false,
              headerName: tOrders("reviews.actions.label"),
              renderCell: ({ row }: GridRenderCellParams<StoreOrderReview>) => (
                <CellStack direction="row">
                  <Tooltip
                    title={
                      row.canReply
                        ? tOrders(
                            row.reply
                              ? "reviews.actions.editReply.title"
                              : "reviews.actions.reply.title",
                          )
                        : tOrders("reviews.actions.reply.expired")
                    }
                  >
                    <span>
                      <IconButton
                        disabled={!row.canReply}
                        onClick={() => handleReply(row)}
                        size="small"
                      >
                        {row.reply ? (
                          <Edit fontSize="small" />
                        ) : (
                          <Reply fontSize="small" />
                        )}
                      </IconButton>
                    </span>
                  </Tooltip>
                  <Tooltip title={tOrders("reviews.actions.deleteReply.title")}>
                    <StyledIconButton
                      color="error"
                      onClick={() => handleDeleteReply(row)}
                      size="small"
                      visible={row.reply !== null}
                    >
                      <Delete fontSize="small" />
                    </StyledIconButton>
                  </Tooltip>
                </CellStack>
              ),
              resizable: false,
              sortable: false,
            },
          ]
        : []),
      {
        field: "createdAt",
        filterOperators: dateFilterOperators,
        headerName: tOrders("createdAt"),
        valueFormatter: (value: string) =>
          format.dateTime(new Date(value), "short"),
      },
      {
        field: "submittedAt",
        filterOperators: dateFilterOperators,
        headerName: tOrders("reviews.submittedAt"),
        valueFormatter: (value: string) =>
          format.dateTime(new Date(value), "short"),
      },
      {
        field: "orderNumber",
        filterable: false,
        headerName: tOrders("orderNumber"),
        sortable: false,
      },
      {
        field: "confirmationNumber",
        filterable: false,
        headerName: tOrders("confirmationNumber"),
        renderCell: ({ value }: GridRenderCellParams<StoreOrderReview>) =>
          value ? (
            <OrderLink
              confirmationNumber={value}
              organizationSlug={organizationSlug}
            />
          ) : (
            <EmptyCell />
          ),
        sortable: false,
      },
      {
        field: "rating",
        filterOperators: numberFilterOperators,
        headerName: tOrders("reviews.rating"),
        renderCell: ({ value }: GridRenderCellParams<StoreOrderReview>) => (
          <CellStack direction="row">
            <Rating readOnly size="small" value={value} />
          </CellStack>
        ),
      },
      {
        field: "items",
        filterable: false,
        headerName: tOrders("reviews.items"),
        renderCell: ({
          row: { items },
        }: GridRenderCellParams<StoreOrderReview>) =>
          items.length ? (
            <CellStack direction="row">
              {items.map(({ liked, menuItemName, orderItemId }) => (
                <Chip
                  color={liked ? "success" : "error"}
                  icon={liked ? <ThumbUp /> : <ThumbDown />}
                  key={orderItemId}
                  label={menuItemName}
                  size="small"
                  variant="outlined"
                />
              ))}
            </CellStack>
          ) : (
            <EmptyCell />
          ),
        sortable: false,
        valueGetter: (_value, { items }: StoreOrderReview) =>
          items
            .map(({ liked, menuItemName }) =>
              tOrders(liked ? "reviews.liked" : "reviews.disliked", {
                name: menuItemName,
              }),
            )
            .join(", "),
      },
      {
        field: "comment",
        filterable: false,
        headerName: tOrders("reviews.comment"),
        maxWidth: 320,
        renderCell: renderEmptyableCell,
        sortable: false,
      },
      {
        align: "left",
        field: "hasReply",
        filterOperators: booleanFilterOperators,
        headerAlign: "left",
        headerName: tOrders("reviews.reply"),
        maxWidth: 320,
        renderCell: ({
          row: { reply },
        }: GridRenderCellParams<StoreOrderReview>) =>
          reply ? <span title={reply}>{reply}</span> : <EmptyCell />,
        sortable: false,
        type: "boolean",
        valueGetter: (_value, { reply }: StoreOrderReview) => reply !== null,
      },
      {
        field: "repliedAt",
        filterable: false,
        headerName: tOrders("reviews.repliedAt"),
        renderCell: renderEmptyableCell,
        sortable: false,
        valueFormatter: (value: string | null) =>
          value ? format.dateTime(new Date(value), "short") : "",
      },
    ],
    [
      booleanFilterOperators,
      canReply,
      dateFilterOperators,
      format,
      handleDeleteReply,
      handleReply,
      numberFilterOperators,
      organizationSlug,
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
    />
  );
};

export default OrderReviews;
