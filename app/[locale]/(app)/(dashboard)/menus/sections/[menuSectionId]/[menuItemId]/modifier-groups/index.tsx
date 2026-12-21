"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";
import useSWR from "swr";

import AuditLogButton from "@/components/AuditLogButton";
import DataGrid from "@/components/DataGrid";
import { renderEmptyableCell } from "@/components/EmptyCell";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";
import { DEFAULT_PAGE_SIZE, getPageSizeOptions } from "@/constants/pagination";

import { useDataGridQueryState } from "@/hooks/useDataGridQueryState";
import {
  useDateFilterOperators,
  useNumberFilterOperators,
  useStringFilterOperators,
} from "@/hooks/useFilterOperators";

import { Stack } from "@mui/material";
import { styled } from "@mui/material/styles";
import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";
import { useGridApiRef } from "@mui/x-data-grid";

import type { FilterOperator, SortDirection } from "@/types/dataGrid";
import type {
  MenuItemModifierGroup,
  MenuItemModifierGroupListResponse,
  ModifierGroupFilterField,
  ModifierGroupSortField,
} from "@/types/menus";

import { getDataGridSearchParams } from "@/utils/dataGrid";
import { fetcher } from "@/utils/fetcher";
import { localize } from "@/utils/locale";

const ActionsStack = styled(Stack)(({ theme }) => ({
  height: "100%",
  alignItems: "center",
  gap: theme.spacing(1),
}));

interface MenuItemModifierGroupsProps {
  canViewAuditLog?: boolean;
  filterField?: ModifierGroupFilterField;
  filterOperator?: FilterOperator;
  filterValue?: string;
  loading?: boolean;
  menuItemId?: string;
  page?: number;
  pageSize?: number;
  quickFilterValue?: string;
  rowCount?: number;
  rows?: MenuItemModifierGroup[];
  sortBy?: ModifierGroupSortField;
  sortDirection?: SortDirection;
}

const MenuItemModifierGroups = ({
  canViewAuditLog = false,
  filterField,
  filterOperator,
  filterValue,
  loading = false,
  menuItemId = "",
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
  quickFilterValue,
  rowCount: initialRowCount = 0,
  rows: initialRows = [],
  sortBy,
  sortDirection,
}: MenuItemModifierGroupsProps) => {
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

  const locale = useLocale();

  const tCommon = useTranslations("common");
  const tMenus = useTranslations("menus");

  const stringFilterOperators = useStringFilterOperators();
  const dateFilterOperators = useDateFilterOperators();
  const numberFilterOperators = useNumberFilterOperators();

  const apiRef = useGridApiRef();

  const {
    data: { data: rows, total: rowCount } = {
      data: initialRows,
      total: initialRowCount,
    },
    isValidating,
  } = useSWR(
    !loading && [
      `/api/menu-items/${menuItemId}/modifier-groups`,
      filterModel.items[0]?.field,
      filterModel.items[0]?.operator,
      filterModel.items[0]?.value,
      filterModel.quickFilterValues,
      paginationModel.page,
      paginationModel.pageSize,
      sortModel,
    ],
    async () => {
      return fetcher<MenuItemModifierGroupListResponse>(
        `/api/menu-items/${menuItemId}/modifier-groups?${getDataGridSearchParams(paginationModel, filterModel, sortModel)}`,
      );
    },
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
      ...(canViewAuditLog
        ? [
            {
              disableColumnMenu: true,
              disableExport: true,
              field: "actions",
              filterable: false,
              headerName: tMenus("items.modifierGroups.actions.label"),
              renderCell: ({
                row,
              }: GridRenderCellParams<MenuItemModifierGroup>) => (
                <ActionsStack direction="row">
                  <AuditLogButton resourceId={row.id} />
                </ActionsStack>
              ),
              resizable: false,
              sortable: false,
            },
          ]
        : []),
      {
        field: "displayName",
        filterOperators: stringFilterOperators,
        headerName: tMenus("modifierGroups.displayName.label"),
        renderCell: renderEmptyableCell,
        valueGetter: (
          _value: unknown,
          { modifierGroup }: MenuItemModifierGroup,
        ) => localize(modifierGroup?.displayName, locale),
      },
      {
        field: "minSelectionCount",
        filterOperators: numberFilterOperators,
        headerName: `${tMenus("modifierGroups.minSelectionCount.label")} ${tCommon("optional")}`,
        renderCell: renderEmptyableCell,
        valueGetter: (
          _value: unknown,
          { modifierGroup }: MenuItemModifierGroup,
        ) => modifierGroup?.minSelectionCount,
      },
      {
        field: "maxSelectionCount",
        filterOperators: numberFilterOperators,
        headerName: `${tMenus("modifierGroups.maxSelectionCount.label")} ${tCommon("optional")}`,
        valueGetter: (
          _value: unknown,
          { modifierGroup }: MenuItemModifierGroup,
        ) =>
          modifierGroup?.maxSelectionCount ??
          tMenus("modifierGroups.maxSelectionCount.unlimited"),
      },
      {
        field: "createdAt",
        filterOperators: dateFilterOperators,
        headerName: tMenus("createdAt"),
        valueFormatter: (value: string) =>
          format.dateTime(new Date(value), "short"),
      },
      {
        field: "updatedAt",
        filterOperators: dateFilterOperators,
        headerName: tMenus("updatedAt"),
        valueFormatter: (value: string) =>
          format.dateTime(new Date(value), "short"),
      },
    ],
    [
      canViewAuditLog,
      dateFilterOperators,
      format,
      locale,
      numberFilterOperators,
      stringFilterOperators,
      tCommon,
      tMenus,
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

export default MenuItemModifierGroups;
