"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useCallback, useMemo, useState } from "react";
import useSWR from "swr";

import ComboGroupDialog from "./ComboGroupDialog";

import DataGrid from "@/components/DataGrid";
import { renderEmptyableCell } from "@/components/EmptyCell";
import { DragHandle, Sortable } from "@/components/Sortable";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";
import { MAX_ORDER_ITEM_OPTIONS } from "@/constants/menus";
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from "@/constants/pagination";

import { arrayMove } from "@dnd-kit/helpers";
import { DragDropProvider, type DragEndEvent } from "@dnd-kit/react";
import { isSortableOperation } from "@dnd-kit/react/sortable";

import { Add, Cancel, Delete, Edit, Save, Sort } from "@mui/icons-material";
import {
  Alert,
  Button,
  DialogContentText,
  IconButton,
  Stack,
  Tooltip,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import type {
  GridColDef,
  GridFilterModel,
  GridPaginationModel,
  GridRenderCellParams,
  GridSortModel,
} from "@mui/x-data-grid";
import { useGridApiRef } from "@mui/x-data-grid";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  CatalogItemComboGroup,
  CatalogItemComboGroupListResponse,
} from "@/types/catalog";
import type { ToolbarMode } from "@/types/dataGrid";

import { isFilteredOrSorted } from "@/utils/dataGrid";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";
import { localize } from "@/utils/locale";

const COMBO_GROUPS_URL = "/api/catalog/combo-groups";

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

interface CatalogItemComboGroupsProps {
  catalogItemId: string;
}

const CatalogItemComboGroups = ({
  catalogItemId,
}: CatalogItemComboGroupsProps) => {
  const [toolbarMode, setToolbarMode] = useState<ToolbarMode>(null);
  const isReorderMode = toolbarMode === "reorder";
  const [draftRows, setDraftRows] = useState<CatalogItemComboGroup[] | null>(
    null,
  );
  const [filterModel, setFilterModel] = useState<GridFilterModel>({
    items: [],
  });
  const [sortModel, setSortModel] = useState<GridSortModel>([]);
  const [paginationModel, setPaginationModel] = useState<GridPaginationModel>({
    page: 0,
    pageSize: DEFAULT_PAGE_SIZE,
  });

  const apiRef = useGridApiRef();

  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const locale = useLocale();

  const tCatalog = useTranslations("catalog");
  const tCommon = useTranslations("common");
  const tMenus = useTranslations("menus");

  const itemComboGroupsUrl = `/api/catalog/items/${catalogItemId}/combo-groups`;

  const {
    data: { data: fetchedRows } = { data: [] },
    isValidating,
    mutate,
  } = useSWR<CatalogItemComboGroupListResponse>(itemComboGroupsUrl, {
    onSuccess: () => {
      setTimeout(() => {
        apiRef.current?.autosizeColumns(autosizeOptions);
      }, 0);
    },
  });

  const rows = draftRows ?? fetchedRows;
  const hasReorderChanges =
    !!draftRows &&
    draftRows.some(({ id }, index) => id !== fetchedRows[index]?.id);

  const incompleteGroupNames = fetchedRows
    .filter(
      ({ choices, minSelectionCount }) =>
        choices.length < minSelectionCount &&
        choices.every(({ catalogSectionId }) => !catalogSectionId),
    )
    .map(({ displayName }) => localize(displayName, locale));
  const minSelectionTotal = fetchedRows.reduce(
    (total, { minSelectionCount }) => total + minSelectionCount,
    0,
  );

  const isReorderDisabled =
    fetchedRows.length < 2 || isFilteredOrSorted(filterModel, sortModel);

  const handleEnterReorderMode = useCallback(() => {
    setDraftRows(fetchedRows);
    setToolbarMode("reorder");
    setTimeout(() => apiRef.current?.autosizeColumns(autosizeOptions), 0);
  }, [apiRef, fetchedRows]);

  const handleSaveReorder = useCallback(() => {
    if (!draftRows) return;

    setDialog({
      content: (
        <DialogContentText>
          {tCatalog.rich("comboGroups.actions.reorderGroup.save.confirm", {
            bold: (chunks) => <strong>{chunks}</strong>,
          })}
        </DialogContentText>
      ),
      onConfirm: async () => {
        try {
          await fetcher(`${itemComboGroupsUrl}/reorder`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ids: draftRows.map(({ id }) => id) }),
          });

          mutate({ data: draftRows, total: draftRows.length });
          setDraftRows(null);
          setToolbarMode(null);

          setTimeout(() => apiRef.current?.autosizeColumns(autosizeOptions), 0);

          enqueueSnackbar(
            tCatalog("comboGroups.actions.reorderGroup.save.success"),
            { variant: "success" },
          );
        } catch (error) {
          enqueueSnackbar(getErrorMessage(error), { variant: "error" });
        }
      },
      open: true,
      title: tCatalog("comboGroups.actions.reorderGroup.save.label"),
    });
  }, [apiRef, draftRows, itemComboGroupsUrl, mutate, setDialog, tCatalog]);

  const handleCancelReorder = useCallback(() => {
    setDraftRows(null);
    setToolbarMode(null);
  }, []);

  const handleDragEnd = ({ operation }: DragEndEvent) => {
    if (!isSortableOperation(operation)) return;

    const { canceled, source } = operation;
    if (canceled || !source) return;

    const fromIndex = source.initialIndex;
    const toIndex = source.index;
    if (fromIndex === toIndex) return;

    setDraftRows(arrayMove(rows, fromIndex, toIndex));
  };

  const handleGroupDialog = useCallback(
    (group?: CatalogItemComboGroup) =>
      setDialog({
        content: (
          <ComboGroupDialog
            catalogItemId={catalogItemId}
            group={group}
            mutate={mutate}
          />
        ),
        formId: "catalog-item-combo-group-form",
        open: true,
        title: tCatalog(
          group
            ? "comboGroups.actions.updateGroup.title"
            : "comboGroups.actions.createGroup.title",
        ),
      }),
    [catalogItemId, mutate, setDialog, tCatalog],
  );

  const handleDeleteGroup = useCallback(
    ({ displayName, id }: CatalogItemComboGroup) => {
      const name = localize(displayName, locale);

      setDialog({
        content: (
          <DialogContentText>
            {tCatalog.rich("comboGroups.actions.deleteGroup.confirm", {
              bold: (chunks) => <strong>{chunks}</strong>,
              name,
            })}
          </DialogContentText>
        ),
        onConfirm: async () => {
          try {
            await fetcher(`${COMBO_GROUPS_URL}/${id}`, { method: "DELETE" });

            enqueueSnackbar(
              tCatalog("comboGroups.actions.deleteGroup.success", { name }),
              { variant: "success" },
            );
          } catch (error) {
            enqueueSnackbar(getErrorMessage(error), { variant: "error" });
          }

          mutate();
        },
        open: true,
        title: tCatalog("comboGroups.actions.deleteGroup.title"),
      });
    },
    [locale, mutate, setDialog, tCatalog],
  );

  const columns = useMemo<GridColDef[]>(
    () => [
      isReorderMode
        ? {
            disableColumnMenu: true,
            field: "reorder",
            filterable: false,
            headerName: tCatalog("reorder"),
            renderCell: () => <DragHandle />,
            resizable: false,
            sortable: false,
          }
        : {
            disableColumnMenu: true,
            disableExport: true,
            field: "actions",
            filterable: false,
            headerName: tCatalog("comboGroups.actions.label"),
            renderCell: ({
              row,
            }: GridRenderCellParams<CatalogItemComboGroup>) => (
              <ActionsStack direction="row">
                <Tooltip
                  title={tCatalog("comboGroups.actions.updateGroup.title")}
                >
                  <IconButton
                    onClick={() => handleGroupDialog(row)}
                    size="small"
                  >
                    <Edit fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip
                  title={tCatalog("comboGroups.actions.deleteGroup.title")}
                >
                  <IconButton
                    color="error"
                    onClick={() => handleDeleteGroup(row)}
                    size="small"
                  >
                    <Delete fontSize="small" />
                  </IconButton>
                </Tooltip>
              </ActionsStack>
            ),
            resizable: false,
            sortable: false,
          },
      {
        field: "displayName",
        headerName: tMenus("modifierGroups.displayName.label"),
        valueGetter: (_value: unknown, row: CatalogItemComboGroup) =>
          localize(row.displayName, locale),
      },
      {
        field: "minSelectionCount",
        headerName: tMenus("modifierGroups.minSelectionCount.label"),
        type: "number",
      },
      {
        field: "maxSelectionCount",
        headerName: tMenus("modifierGroups.maxSelectionCount.label"),
        type: "number",
      },
      {
        field: "includedPrice",
        headerName: `${tCatalog("comboGroups.includedPrice.label")} ${tCommon("optional")}`,
        renderCell: renderEmptyableCell,
        type: "number",
        valueFormatter: (value: number | null) =>
          value == null ? "" : format.number(value),
        valueGetter: (value: CatalogItemComboGroup["includedPrice"]) =>
          value == null ? null : Number(value),
      },
      {
        field: "choices",
        headerName: tCatalog("comboGroups.choices.label"),
        type: "number",
        valueGetter: (value: CatalogItemComboGroup["choices"]) => value.length,
      },
      {
        field: "createdAt",
        headerName: tCatalog("createdAt"),
        type: "dateTime",
        valueFormatter: (value: Date) => format.dateTime(value, "short"),
        valueGetter: (value: string) => new Date(value),
      },
      {
        field: "updatedAt",
        headerName: tCatalog("updatedAt"),
        type: "dateTime",
        valueFormatter: (value: Date) => format.dateTime(value, "short"),
        valueGetter: (value: string) => new Date(value),
      },
    ],
    [
      format,
      handleDeleteGroup,
      handleGroupDialog,
      isReorderMode,
      locale,
      tCatalog,
      tCommon,
      tMenus,
    ],
  );

  return (
    <>
      <ToolbarStack direction="row">
        {isReorderMode ? (
          <>
            <Button
              onClick={handleCancelReorder}
              size="small"
              startIcon={<Cancel />}
              variant="outlined"
            >
              {tCatalog("comboGroups.actions.reorderGroup.cancel.label")}
            </Button>
            <Button
              disabled={!hasReorderChanges}
              onClick={handleSaveReorder}
              size="small"
              startIcon={<Save />}
              variant="contained"
            >
              {tCatalog("comboGroups.actions.reorderGroup.save.label")}
            </Button>
          </>
        ) : (
          <>
            <Button
              onClick={() => handleGroupDialog()}
              size="small"
              startIcon={<Add />}
              variant="contained"
            >
              {tCatalog("comboGroups.actions.createGroup.title")}
            </Button>
            <Button
              disabled={isReorderDisabled}
              onClick={handleEnterReorderMode}
              size="small"
              startIcon={<Sort />}
              variant="outlined"
            >
              {tCatalog("comboGroups.actions.reorderGroup.title")}
            </Button>
          </>
        )}
      </ToolbarStack>
      {minSelectionTotal > MAX_ORDER_ITEM_OPTIONS && (
        <Alert severity="warning">
          {tCatalog("comboGroups.minSelectionTotalExceeded", {
            max: MAX_ORDER_ITEM_OPTIONS,
            total: minSelectionTotal,
          })}
        </Alert>
      )}
      {!!incompleteGroupNames.length && (
        <Alert severity="warning">
          {tCatalog("comboGroups.choicesInsufficient", {
            names: format.list(incompleteGroupNames),
          })}
        </Alert>
      )}
      <DragDropProvider onDragEnd={handleDragEnd}>
        <DataGrid
          {...DATA_GRID_PROPS}
          apiRef={apiRef}
          columns={columns}
          disableColumnFilter={isReorderMode}
          disableColumnSorting={isReorderMode}
          filterModel={filterModel}
          hideFooterPagination={isReorderMode}
          loading={isValidating}
          onFilterModelChange={setFilterModel}
          onPaginationModelChange={(model) => {
            if (!isReorderMode) setPaginationModel(model);
            apiRef.current?.autosizeColumns(autosizeOptions);
          }}
          onSortModelChange={setSortModel}
          paginationModel={
            isReorderMode
              ? { page: 0, pageSize: MAX_PAGE_SIZE }
              : paginationModel
          }
          rows={rows}
          slotProps={{
            ...DATA_GRID_PROPS.slotProps,
            toolbar: { disableQuickFilter: isReorderMode },
          }}
          slots={{
            ...DATA_GRID_PROPS.slots,
            row: isReorderMode ? Sortable : undefined,
          }}
          sortModel={sortModel}
        />
      </DragDropProvider>
    </>
  );
};

export default CatalogItemComboGroups;
