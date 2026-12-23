"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useCallback, useMemo } from "react";
import useSWR from "swr";

import ComboGroupDialog from "./ComboGroupDialog";

import DataGrid from "@/components/DataGrid";
import { renderEmptyableCell } from "@/components/EmptyCell";
import { DragHandle } from "@/components/Sortable";

import { MAX_ORDER_ITEM_OPTIONS } from "@/constants/menus";

import { DragDropProvider } from "@dnd-kit/react";

import { useReorderDataGrid } from "@/hooks/useReorderDataGrid";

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
import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  CatalogItemComboGroup,
  CatalogItemComboGroupListResponse,
} from "@/types/catalog";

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
  const {
    autosizeColumns,
    draftRows,
    gridProps,
    handleDragEnd,
    isFilteredOrSorted,
    isReorderMode,
    setDraftRows,
  } = useReorderDataGrid<CatalogItemComboGroup>();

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
    onSuccess: autosizeColumns,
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

  const isReorderDisabled = fetchedRows.length < 2 || isFilteredOrSorted;

  const handleEnterReorderMode = useCallback(() => {
    setDraftRows(fetchedRows);
    autosizeColumns();
  }, [autosizeColumns, fetchedRows, setDraftRows]);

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
          autosizeColumns();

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
  }, [
    autosizeColumns,
    draftRows,
    itemComboGroupsUrl,
    mutate,
    setDialog,
    tCatalog,
    setDraftRows,
  ]);

  const handleCancelReorder = () => setDraftRows(null);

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
          {...gridProps}
          columns={columns}
          loading={isValidating}
          rows={rows}
        />
      </DragDropProvider>
    </>
  );
};

export default CatalogItemComboGroups;
