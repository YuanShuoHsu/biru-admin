"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useCallback, useMemo } from "react";
import useSWR from "swr";

import AdjustPointsDialog from "../AdjustPointsDialog";

import DataGrid from "@/components/DataGrid";
import EmptyCell, { renderEmptyableCell } from "@/components/EmptyCell";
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

import { Add, Exposure } from "@mui/icons-material";
import { Button, Chip, IconButton, Stack, Tooltip } from "@mui/material";
import { styled } from "@mui/material/styles";
import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";
import { useGridApiRef } from "@mui/x-data-grid";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { FilterOperator, SortDirection } from "@/types/dataGrid";
import type {
  OrganizationPointTransaction,
  OrganizationPointTransactionListResponse,
  PointTransactionFilterField,
  PointTransactionSortField,
} from "@/types/points";

import { getDataGridSearchParams } from "@/utils/dataGrid";
import { getPointTransactionEnumOptions } from "@/utils/enumOptions";
import { fetcher } from "@/utils/fetcher";

const ToolbarStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(2),
}));

interface PointTransactionsProps {
  closed: boolean;
  filterField?: PointTransactionFilterField;
  filterOperator?: FilterOperator;
  filterValue?: string;
  organizationSlug: string;
  ownerOnlyAbovePoints: number | null;
  page: number;
  pageSize?: number;
  quickFilterValue?: string;
  rowCount: number;
  rows: OrganizationPointTransaction[];
  sortBy?: PointTransactionSortField;
  sortDirection?: SortDirection;
}

const PointTransactions = ({
  closed,
  filterField,
  filterOperator,
  filterValue,
  organizationSlug,
  ownerOnlyAbovePoints,
  page,
  pageSize = DEFAULT_PAGE_SIZE,
  quickFilterValue,
  rowCount: initialRowCount,
  rows: initialRows,
  sortBy,
  sortDirection,
}: PointTransactionsProps) => {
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

  const dateFilterOperators = useDateFilterOperators();
  const enumFilterOperators = useEnumFilterOperators();
  const numberFilterOperators = useNumberFilterOperators();
  const stringFilterOperators = useStringFilterOperators();

  const format = useFormatter();

  const apiRef = useGridApiRef();

  const { setDialog } = useDialogStore((state) => state);

  const tAuth = useTranslations("auth");
  const tCommon = useTranslations("common");
  const tOrganizations = useTranslations("organizations");

  const enumOptions = useMemo(
    () => getPointTransactionEnumOptions(tAuth),
    [tAuth],
  );

  const {
    data: { data: rows, total: rowCount } = {
      data: initialRows,
      total: initialRowCount,
    },
    isValidating,
    mutate,
  } = useSWR(
    [
      `/api/organizations/${organizationSlug}/point-transactions`,
      filterModel.items[0]?.field,
      filterModel.items[0]?.operator,
      filterModel.items[0]?.value,
      filterModel.quickFilterValues,
      paginationModel.page,
      paginationModel.pageSize,
      sortModel,
    ],
    async () =>
      fetcher<OrganizationPointTransactionListResponse>(
        `/api/organizations/${organizationSlug}/point-transactions?${getDataGridSearchParams(paginationModel, filterModel, sortModel, enumOptions)}`,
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

  const handleAdjustPoints = useCallback(
    (defaultEmail?: string) => {
      setDialog({
        content: (
          <AdjustPointsDialog
            defaultEmail={defaultEmail}
            mutate={mutate}
            organizationSlug={organizationSlug}
            ownerOnlyAbovePoints={ownerOnlyAbovePoints}
          />
        ),
        formId: "adjust-points-form",
        open: true,
        title: tOrganizations("points.adjust.title"),
      });
    },
    [mutate, organizationSlug, ownerOnlyAbovePoints, setDialog, tOrganizations],
  );

  const columns = useMemo<GridColDef[]>(
    () => [
      {
        disableColumnMenu: true,
        disableExport: true,
        field: "actions",
        filterable: false,
        headerName: tOrganizations("actions.label"),
        renderCell: ({
          row: { userEmail },
        }: GridRenderCellParams<OrganizationPointTransaction>) =>
          userEmail && (
            <Tooltip title={tOrganizations("points.adjust.title")}>
              <span>
                <IconButton
                  aria-label={tOrganizations("points.adjust.title")}
                  disabled={closed}
                  onClick={() => handleAdjustPoints(userEmail)}
                  size="small"
                >
                  <Exposure fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
          ),
        resizable: false,
        sortable: false,
      },
      {
        field: "createdAt",
        filterOperators: dateFilterOperators,
        headerName: tOrganizations("points.transactions.createdAt"),
        valueFormatter: (value: string) =>
          format.dateTime(new Date(value), "short"),
      },
      {
        field: "userName",
        filterOperators: stringFilterOperators,
        headerName: tOrganizations("points.transactions.userName"),
      },
      {
        field: "userEmail",
        filterOperators: stringFilterOperators,
        headerName: tOrganizations("points.transactions.userEmail"),
      },
      {
        field: "type",
        filterOperators: enumFilterOperators,
        headerName: tOrganizations("points.transactions.type"),
        type: "singleSelect",
        valueOptions: enumOptions.type,
      },
      {
        field: "points",
        filterOperators: numberFilterOperators,
        headerName: tOrganizations("points.transactions.points"),
        renderCell: ({
          row: { points },
        }: GridRenderCellParams<OrganizationPointTransaction>) => (
          <Chip
            color={points < 0 ? "error" : "success"}
            label={tAuth("points.points", {
              count: points,
              points: format.number(points, { signDisplay: "exceptZero" }),
            })}
            size="small"
            variant="outlined"
          />
        ),
        type: "number",
      },
      {
        field: "remainingPoints",
        filterOperators: numberFilterOperators,
        headerName: tOrganizations("points.transactions.remainingPoints"),
        type: "number",
        valueFormatter: (value: number) => format.number(value),
      },
      {
        field: "confirmationNumber",
        filterOperators: stringFilterOperators,
        headerName: tOrganizations("points.transactions.confirmationNumber"),
        renderCell: ({
          value,
        }: GridRenderCellParams<OrganizationPointTransaction>) =>
          value ? (
            <OrderLink
              confirmationNumber={value}
              organizationSlug={organizationSlug}
            />
          ) : (
            <EmptyCell />
          ),
      },
      {
        field: "note",
        filterOperators: stringFilterOperators,
        headerName: tOrganizations("points.transactions.note"),
        renderCell: renderEmptyableCell,
      },
      {
        field: "adjustedByName",
        filterable: false,
        headerName: tOrganizations("points.transactions.adjustedByName"),
        renderCell: renderEmptyableCell,
        sortable: false,
        valueGetter: (
          value: string | null,
          { isReward, type }: OrganizationPointTransaction,
        ) =>
          type === "adjust" && !isReward
            ? (value ?? tCommon("deletedAccount"))
            : null,
      },
      {
        field: "adjustedByEmail",
        filterOperators: stringFilterOperators,
        headerName: tOrganizations("points.transactions.adjustedByEmail"),
        renderCell: renderEmptyableCell,
      },
      {
        field: "expiresAt",
        filterOperators: dateFilterOperators,
        headerName: tOrganizations("points.transactions.expiresAt"),
        renderCell: renderEmptyableCell,
        valueFormatter: (value: string | null) =>
          value ? format.dateTime(new Date(value), "short") : "",
      },
    ],
    [
      closed,
      dateFilterOperators,
      enumFilterOperators,
      enumOptions,
      format,
      handleAdjustPoints,
      numberFilterOperators,
      organizationSlug,
      stringFilterOperators,
      tAuth,
      tCommon,
      tOrganizations,
    ],
  );

  return (
    <>
      <ToolbarStack direction="row">
        <Button
          disabled={closed}
          onClick={() => handleAdjustPoints()}
          size="small"
          startIcon={<Add />}
          variant="contained"
        >
          {tOrganizations("points.adjust.title")}
        </Button>
      </ToolbarStack>
      <DataGrid
        {...DATA_GRID_PROPS}
        apiRef={apiRef}
        columns={columns}
        filterMode="server"
        filterModel={filterModel}
        loading={isValidating}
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
          },
        }}
      />
    </>
  );
};

export default PointTransactions;
