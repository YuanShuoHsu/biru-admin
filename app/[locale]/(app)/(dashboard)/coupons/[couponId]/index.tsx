"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useMemo } from "react";
import useSWR from "swr";

import DataGrid from "@/components/DataGrid";
import EmptyCell, { renderEmptyableCell } from "@/components/EmptyCell";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";
import {
  DEFAULT_PAGE_SIZE,
  DEFAULT_PAGINATION_QUERY,
  getPageSizeOptions,
} from "@/constants/pagination";

import { useOrganizations } from "@/hooks/organizations";
import { useDataGridQueryState } from "@/hooks/useDataGridQueryState";
import {
  useDateFilterOperators,
  useEnumFilterOperators,
  useStringFilterOperators,
} from "@/hooks/useFilterOperators";

import { Chip, Link, Stack } from "@mui/material";
import { styled } from "@mui/material/styles";
import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";
import { useGridApiRef } from "@mui/x-data-grid";

import type {
  CouponRecipient,
  CouponRecipientFilterField,
  CouponRecipientListResponse,
  CouponRecipientSortField,
} from "@/types/coupons";
import type { FilterOperator, SortDirection } from "@/types/dataGrid";

import { getDataGridSearchParams } from "@/utils/dataGrid";
import { getCouponRecipientEnumOptions } from "@/utils/enumOptions";
import { fetcher } from "@/utils/fetcher";
import { getHref } from "@/utils/href";

const StyledStack = styled(Stack)({
  alignItems: "center",
  height: "100%",
});

interface CouponRecipientsProps {
  couponId?: string;
  filterField?: CouponRecipientFilterField;
  filterOperator?: FilterOperator;
  filterValue?: string;
  loading?: boolean;
  page?: number;
  pageSize?: number;
  quickFilterValue?: string;
  rowCount?: number;
  rows?: CouponRecipient[];
  sortBy?: CouponRecipientSortField;
  sortDirection?: SortDirection;
}

const CouponRecipients = ({
  couponId,
  filterField,
  filterOperator,
  filterValue,
  loading = false,
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
  quickFilterValue,
  rowCount: initialRowCount = 0,
  rows: initialRows = [],
  sortBy,
  sortDirection,
}: CouponRecipientsProps) => {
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

  const { data: organizations } = useOrganizations();

  const apiRef = useGridApiRef();

  const format = useFormatter();

  const tCommon = useTranslations("common");
  const tCoupons = useTranslations("coupons");

  const stringFilterOperators = useStringFilterOperators();
  const enumFilterOperators = useEnumFilterOperators();
  const dateFilterOperators = useDateFilterOperators();

  const enumOptions = useMemo(
    () => getCouponRecipientEnumOptions(tCoupons),
    [tCoupons],
  );

  const {
    data: { data: rows, total: rowCount } = {
      data: initialRows,
      total: initialRowCount,
    },
    isValidating,
  } = useSWR(
    !loading && [
      `/api/coupons/${couponId}/recipients`,
      filterModel.items[0]?.field,
      filterModel.items[0]?.operator,
      filterModel.items[0]?.value,
      filterModel.quickFilterValues,
      paginationModel.page,
      paginationModel.pageSize,
      sortModel,
    ],
    ([path]) =>
      fetcher<CouponRecipientListResponse>(
        `${path}?${getDataGridSearchParams(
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

  const columns = useMemo<GridColDef[]>(
    () => [
      {
        field: "userEmail",
        filterOperators: stringFilterOperators,
        headerName: tCoupons("recipients.recipient"),
      },
      {
        field: "source",
        filterOperators: enumFilterOperators,
        headerName: tCoupons("recipients.source"),
        renderCell: ({
          row: { source },
        }: GridRenderCellParams<CouponRecipient>) => (
          <StyledStack direction="row">
            <Chip
              label={tCoupons(`source.${source}`)}
              size="small"
              variant="outlined"
            />
          </StyledStack>
        ),
        type: "singleSelect",
        valueOptions: enumOptions.source,
      },
      {
        field: "grantedByEmail",
        filterOperators: stringFilterOperators,
        headerName: tCoupons("recipients.grantedBy"),
        renderCell: renderEmptyableCell,
        valueGetter: (
          _value: unknown,
          { grantedByDeleted, grantedByEmail, source }: CouponRecipient,
        ) =>
          source !== "granted"
            ? ""
            : grantedByDeleted
              ? tCommon("deletedAccount")
              : grantedByEmail || tCoupons("recipients.unknownGranter"),
      },
      {
        field: "createdAt",
        filterOperators: dateFilterOperators,
        headerName: tCoupons("recipients.receivedAt"),
        valueFormatter: (value: string) =>
          format.dateTime(new Date(value), "short"),
      },
      {
        field: "usedAt",
        filterOperators: enumFilterOperators,
        headerName: tCoupons("recipients.status"),
        renderCell: ({
          row: { status },
        }: GridRenderCellParams<CouponRecipient>) => (
          <StyledStack direction="row">
            <Chip
              color={status === "unused" ? "success" : "default"}
              label={tCoupons(`recipients.${status}`)}
              size="small"
              variant="outlined"
            />
          </StyledStack>
        ),
        type: "singleSelect",
        valueGetter: (_value: unknown, { status }: CouponRecipient) => status,
        valueOptions: enumOptions.usedAt,
      },
      {
        field: "expiresAt",
        filterable: false,
        headerName: tCoupons("recipients.expiresAt"),
        renderCell: renderEmptyableCell,
        sortable: false,
        valueGetter: (value: CouponRecipient["expiresAt"]) =>
          value ? format.dateTime(new Date(value), "short") : "",
      },
      {
        field: "usedTime",
        filterable: false,
        headerName: tCoupons("recipients.usedAt"),
        renderCell: renderEmptyableCell,
        sortable: false,
        valueGetter: (_value: unknown, { usedAt }: CouponRecipient) =>
          usedAt ? format.dateTime(new Date(usedAt), "short") : "",
      },
      {
        field: "confirmationNumber",
        filterable: false,
        headerName: tCoupons("recipients.order"),
        renderCell: ({
          row: { confirmationNumber, organizationSlug },
        }: GridRenderCellParams<CouponRecipient>) =>
          !confirmationNumber ? (
            <EmptyCell />
          ) : organizations?.some(({ slug }) => slug === organizationSlug) ? (
            <Link
              href={getHref("/orders/list", {
                ...DEFAULT_PAGINATION_QUERY,
                filterField: "confirmationNumber",
                filterOperator: "equals",
                filterValue: confirmationNumber,
                organization: organizationSlug,
              })}
              underline="hover"
            >
              {confirmationNumber}
            </Link>
          ) : (
            confirmationNumber
          ),
        sortable: false,
      },
    ],
    [
      dateFilterOperators,
      enumFilterOperators,
      enumOptions,
      format,
      organizations,
      stringFilterOperators,
      tCommon,
      tCoupons,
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

export default CouponRecipients;
