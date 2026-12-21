"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useCallback, useMemo } from "react";
import useSWR from "swr";

import AuditLogButton from "@/components/AuditLogButton";
import DataGrid from "@/components/DataGrid";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";
import {
  DEFAULT_PAGE_SIZE,
  DEFAULT_PAGINATION_QUERY,
  getPageSizeOptions,
} from "@/constants/pagination";

import { useDataGridQueryState } from "@/hooks/useDataGridQueryState";
import {
  useDateFilterOperators,
  useNumberFilterOperators,
  useStringFilterOperators,
} from "@/hooks/useFilterOperators";

import { useRouter } from "@/i18n/navigation";

import { Checklist } from "@mui/icons-material";
import { IconButton, Stack, Tooltip } from "@mui/material";
import { styled } from "@mui/material/styles";
import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";
import { useGridApiRef } from "@mui/x-data-grid";

import type { FilterOperator, SortDirection } from "@/types/dataGrid";
import type {
  Menu,
  ModifierGroup,
  ModifierGroupFilterField,
  ModifierGroupListResponse,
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

interface ModifierGroupsProps {
  canViewAuditLog?: boolean;
  filterField?: ModifierGroupFilterField;
  filterOperator?: FilterOperator;
  filterValue?: string;
  loading?: boolean;
  menu?: Menu;
  page?: number;
  pageSize?: number;
  quickFilterValue?: string;
  rowCount?: number;
  rows?: ModifierGroup[];
  sortBy?: ModifierGroupSortField;
  sortDirection?: SortDirection;
}

const ModifierGroups = ({
  canViewAuditLog = false,
  filterField,
  filterOperator,
  filterValue,
  loading = false,
  menu,
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
  quickFilterValue,
  rowCount: initialRowCount = 0,
  rows: initialRows = [],
  sortBy,
  sortDirection,
}: ModifierGroupsProps) => {
  const menuId = menu?.id ?? "";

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
  const numberFilterOperators = useNumberFilterOperators();
  const stringFilterOperators = useStringFilterOperators();

  const format = useFormatter();

  const apiRef = useGridApiRef();

  const locale = useLocale();

  const router = useRouter();

  const searchParams = useSearchParams();
  const organization = searchParams.get("organization");

  const tCommon = useTranslations("common");
  const tMenus = useTranslations("menus");

  const {
    data: { data: rows, total: rowCount } = {
      data: initialRows,
      total: initialRowCount,
    },
    isValidating,
  } = useSWR(
    !loading && [
      `/api/menus/${menuId}/modifier-groups`,
      filterModel.items[0]?.field,
      filterModel.items[0]?.operator,
      filterModel.items[0]?.value,
      filterModel.quickFilterValues,
      paginationModel.page,
      paginationModel.pageSize,
      sortModel,
    ],
    async () => {
      return fetcher<ModifierGroupListResponse>(
        `/api/menus/${menuId}/modifier-groups?${getDataGridSearchParams(paginationModel, filterModel, sortModel)}`,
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

  const handleViewModifiers = useCallback(
    (group: ModifierGroup) => {
      const params = new URLSearchParams({
        ...(organization && { organization }),
        ...DEFAULT_PAGINATION_QUERY,
      });
      router.push(`/menus/modifier-groups/${group.id}?${params.toString()}`);
    },
    [organization, router],
  );

  const columns = useMemo<GridColDef[]>(
    () => [
      {
        disableColumnMenu: true,
        disableExport: true,
        field: "actions",
        filterable: false,
        headerName: tMenus("modifierGroups.actions.label"),
        renderCell: ({ row }: GridRenderCellParams<ModifierGroup>) => (
          <ActionsStack direction="row">
            <Tooltip
              title={tMenus("modifierGroups.actions.viewModifiers.title")}
            >
              <IconButton
                onClick={(event) => {
                  event.stopPropagation();

                  handleViewModifiers(row);
                }}
                size="small"
              >
                <Checklist fontSize="small" />
              </IconButton>
            </Tooltip>
            {canViewAuditLog && <AuditLogButton resourceId={row.id} />}
          </ActionsStack>
        ),
        resizable: false,
        sortable: false,
      },
      {
        field: "displayName",
        filterOperators: stringFilterOperators,
        headerName: tMenus("modifierGroups.displayName.label"),
        valueGetter: (_value: unknown, { displayName }: ModifierGroup) =>
          localize(displayName, locale),
      },
      {
        field: "minSelectionCount",
        filterOperators: numberFilterOperators,
        headerName: `${tMenus("modifierGroups.minSelectionCount.label")} ${tCommon("optional")}`,
      },
      {
        field: "maxSelectionCount",
        filterOperators: numberFilterOperators,
        headerName: `${tMenus("modifierGroups.maxSelectionCount.label")} ${tCommon("optional")}`,
        renderCell: ({
          row: { maxSelectionCount },
        }: GridRenderCellParams<ModifierGroup>) =>
          maxSelectionCount ??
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
      handleViewModifiers,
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

export default ModifierGroups;
