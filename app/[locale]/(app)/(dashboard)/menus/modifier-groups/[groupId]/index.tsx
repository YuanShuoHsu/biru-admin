"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useCallback, useMemo } from "react";
import useSWR from "swr";

import UpdateModifierDialog from "./UpdateModifierDialog";

import AuditLogButton from "@/components/AuditLogButton";
import DataGrid from "@/components/DataGrid";
import EmptyCell, { renderEmptyableCell } from "@/components/EmptyCell";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";
import { ITEM_AVAILABILITY_COLOR_MAP } from "@/constants/itemAvailability";
import { MODE_COLORS } from "@/constants/orderMode";
import { DEFAULT_PAGE_SIZE, getPageSizeOptions } from "@/constants/pagination";

import { useDataGridQueryState } from "@/hooks/useDataGridQueryState";
import {
  useDateFilterOperators,
  useEnumFilterOperators,
  useNumberFilterOperators,
  useStringFilterOperators,
} from "@/hooks/useFilterOperators";
import { useFormatMoney } from "@/hooks/useFormatMoney";

import { Edit, SoupKitchen } from "@mui/icons-material";
import { Chip, IconButton, Stack, Tooltip } from "@mui/material";
import { styled } from "@mui/material/styles";
import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";
import { useGridApiRef } from "@mui/x-data-grid";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { orderModeValues } from "@/types/api";
import type { FilterOperator, SortDirection } from "@/types/dataGrid";
import type {
  Modifier,
  ModifierFilterField,
  ModifierGroup,
  ModifierListResponse,
  ModifierSortField,
} from "@/types/menus";

import { getDataGridSearchParams } from "@/utils/dataGrid";
import { getMenuEnumOptions } from "@/utils/enumOptions";
import { fetcher } from "@/utils/fetcher";
import { getHref } from "@/utils/href";
import { localize } from "@/utils/locale";

const ActionsStack = styled(Stack)(({ theme }) => ({
  height: "100%",
  alignItems: "center",
  gap: theme.spacing(1),
}));

const StyledIconButton = styled(IconButton, {
  shouldForwardProp: (prop) => prop !== "visible",
})<{ visible: boolean }>(({ visible }) => ({
  visibility: visible ? "visible" : "hidden",
}));

const ChipsStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(0.5),
  height: "100%",
}));

interface ModifiersProps {
  canViewAuditLog?: boolean;
  canViewRecipe?: boolean;
  canUpdateAvailability?: boolean;
  canWrite?: boolean;
  filterField?: ModifierFilterField;
  filterOperator?: FilterOperator;
  filterValue?: string;
  group?: ModifierGroup;
  loading?: boolean;
  page?: number;
  pageSize?: number;
  quickFilterValue?: string;
  rowCount?: number;
  rows?: Modifier[];
  sortBy?: ModifierSortField;
  sortDirection?: SortDirection;
}

const Modifiers = ({
  canViewAuditLog = false,
  canViewRecipe = false,
  canUpdateAvailability = false,
  canWrite = false,
  filterField,
  filterOperator,
  filterValue,
  group,
  loading = false,
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
  quickFilterValue,
  rowCount: initialRowCount = 0,
  rows: initialRows = [],
  sortBy,
  sortDirection,
}: ModifiersProps) => {
  const groupId = group?.id ?? "";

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

  const apiRef = useGridApiRef();

  const locale = useLocale();

  const searchParams = useSearchParams();

  const tCommon = useTranslations("common");
  const tInventory = useTranslations("inventory");
  const tMenus = useTranslations("menus");

  const formatMoney = useFormatMoney();
  const tOrder = useTranslations("order");

  const enumOptions = useMemo(
    () => getMenuEnumOptions(tMenus, tOrder),
    [tMenus, tOrder],
  );

  const {
    data: { data: rows, total: rowCount } = {
      data: initialRows,
      total: initialRowCount,
    },
    mutate,
    isValidating,
  } = useSWR(
    !loading && [
      `/api/modifier-groups/${groupId}/modifiers`,
      filterModel.items[0]?.field,
      filterModel.items[0]?.operator,
      filterModel.items[0]?.value,
      filterModel.quickFilterValues,
      paginationModel.page,
      paginationModel.pageSize,
      sortModel,
    ],
    async () => {
      return fetcher<ModifierListResponse>(
        `/api/modifier-groups/${groupId}/modifiers?${getDataGridSearchParams(paginationModel, filterModel, sortModel, enumOptions)}`,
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

  const handleUpdateModifier = useCallback(
    (modifier: Modifier) => {
      setDialog({
        content: (
          <UpdateModifierDialog
            canWrite={canWrite}
            modifier={modifier}
            mutate={mutate}
          />
        ),
        formId: "update-modifier-form",
        open: true,
        title: tMenus("modifiers.actions.updateModifier.title"),
      });
    },
    [canWrite, mutate, setDialog, tMenus],
  );

  const canUpdateModifier = useCallback(
    ({ availability }: Modifier) =>
      canWrite || (canUpdateAvailability && availability !== "Discontinued"),
    [canUpdateAvailability, canWrite],
  );

  const hasUpdatableModifier = useMemo(
    () => rows.some(canUpdateModifier),
    [canUpdateModifier, rows],
  );

  const columns = useMemo<GridColDef[]>(
    () => [
      ...(canWrite || canUpdateAvailability || canViewAuditLog || canViewRecipe
        ? [
            {
              disableColumnMenu: true,
              disableExport: true,
              field: "actions",
              filterable: false,
              headerName: tMenus("modifiers.actions.label"),
              renderCell: ({ row }: GridRenderCellParams<Modifier>) => (
                <ActionsStack direction="row">
                  {hasUpdatableModifier && (
                    <Tooltip
                      title={tMenus("modifiers.actions.updateModifier.title")}
                    >
                      <StyledIconButton
                        onClick={(event) => {
                          event.stopPropagation();

                          if (canUpdateModifier(row)) handleUpdateModifier(row);
                        }}
                        size="small"
                        visible={canUpdateModifier(row)}
                      >
                        <Edit fontSize="small" />
                      </StyledIconButton>
                    </Tooltip>
                  )}
                  {canViewRecipe && (
                    <Tooltip title={tInventory("recipes.label")}>
                      <IconButton
                        href={getHref(
                          `/menus/modifier-groups/${groupId}/${row.id}/ingredients`,
                          { organization: searchParams.get("organization") },
                        )}
                        size="small"
                      >
                        <SoupKitchen fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  )}
                  {canViewAuditLog && <AuditLogButton resourceId={row.id} />}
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
        headerName: tMenus("modifiers.displayName.label"),
        valueGetter: (_value: unknown, { displayName }: Modifier) =>
          localize(displayName, locale),
      },
      {
        field: "priceAdjustment",
        filterOperators: numberFilterOperators,
        headerName: `${tMenus("modifiers.priceAdjustment.label")} ${tCommon("optional")}`,
        renderCell: ({
          row: { priceAdjustment, priceCurrency },
        }: GridRenderCellParams<Modifier>) =>
          priceAdjustment == null ? (
            <EmptyCell />
          ) : (
            formatMoney(Number(priceAdjustment), priceCurrency)
          ),
      },
      {
        field: "availability",
        filterOperators: enumFilterOperators,
        headerName: tMenus("availability.label"),
        renderCell: ({
          row: { availability },
        }: GridRenderCellParams<Modifier>) =>
          availability ? (
            <Chip
              color={ITEM_AVAILABILITY_COLOR_MAP[availability]}
              label={tMenus(`availability.options.${availability}`)}
              size="small"
              variant="outlined"
            />
          ) : (
            <EmptyCell />
          ),
        type: "singleSelect",
        valueOptions: enumOptions.availability,
      },
      {
        field: "availableModes",
        filterOperators: enumFilterOperators,
        headerName: tMenus("availableModes.label"),
        sortable: false,
        type: "singleSelect",
        valueFormatter: (value: Modifier["availableModes"]) =>
          orderModeValues
            .filter((mode) => value.includes(mode))
            .map((mode) => tOrder(`mode.${mode}.label`))
            .join(tCommon("delimiter")),
        valueOptions: enumOptions.availableModes,
        renderCell: ({
          row: { availableModes },
        }: GridRenderCellParams<Modifier>) => (
          <ChipsStack direction="row">
            {orderModeValues
              .filter((mode) => availableModes.includes(mode))
              .map((mode) => (
                <Chip
                  color={MODE_COLORS[mode]}
                  key={mode}
                  label={tOrder(`mode.${mode}.label`)}
                  size="small"
                  variant="outlined"
                />
              ))}
          </ChipsStack>
        ),
      },
      {
        field: "inventoryLevel",
        filterable: false,
        headerName: `${tMenus("items.offers.inventoryLevel.value.label")} ${tCommon("optional")}`,
        renderCell: renderEmptyableCell,
        sortable: false,
        valueGetter: (
          _value: unknown,
          { dailyLimit, inventoryLevel }: Modifier,
        ) =>
          [
            inventoryLevel?.value == null
              ? ""
              : dailyLimit == null
                ? format.number(inventoryLevel.value)
                : `${format.number(inventoryLevel.value)} / ${format.number(dailyLimit)}`,
            inventoryLevel?.unitText,
          ]
            .join(" ")
            .trim(),
      },
      {
        field: "eligibleQuantity",
        filterable: false,
        headerName: `${tMenus("items.offers.eligibleQuantity.maxValue.label")} ${tCommon("optional")}`,
        renderCell: renderEmptyableCell,
        sortable: false,
        valueGetter: (_value: unknown, { eligibleQuantity }: Modifier) =>
          eligibleQuantity == null
            ? ""
            : format.number(eligibleQuantity.maxValue),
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
      canUpdateAvailability,
      canUpdateModifier,
      canViewAuditLog,
      canViewRecipe,
      canWrite,
      dateFilterOperators,
      enumFilterOperators,
      enumOptions,
      format,
      formatMoney,
      groupId,
      handleUpdateModifier,
      hasUpdatableModifier,
      locale,
      numberFilterOperators,
      searchParams,
      stringFilterOperators,
      tCommon,
      tInventory,
      tMenus,
      tOrder,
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

export default Modifiers;
