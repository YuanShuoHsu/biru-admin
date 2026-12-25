"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useCallback, useMemo } from "react";
import useSWR from "swr";

import PromoteButton from "../../PromoteButton";
import CatalogModifierGroupDialog from "./CatalogModifierGroupDialog";

import AuditLogButton from "@/components/AuditLogButton";
import DataGrid from "@/components/DataGrid";
import ImportCsvDialog from "@/components/ImportCsvDialog";
import { DragHandle } from "@/components/Sortable";

import { DragDropProvider } from "@dnd-kit/react";

import { useCatalogScopeLabel } from "@/hooks/useCatalogScopeLabel";
import { useReorderDataGrid } from "@/hooks/useReorderDataGrid";

import {
  Add,
  Cancel,
  Checklist,
  Delete,
  Edit,
  Save,
  Sort,
  UploadFile,
} from "@mui/icons-material";
import {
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
  CatalogModifierGroup,
  CatalogModifierGroupListResponse,
} from "@/types/catalog";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";
import { localize } from "@/utils/locale";

const MODIFIER_GROUPS_URL = "/api/catalog/modifier-groups";
const MODIFIER_GROUPS_PATH = "/catalog/modifier-groups";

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

const isBrandGroup = ({ ownerOrganizationId }: CatalogModifierGroup) =>
  ownerOrganizationId === null;

const CatalogModifierGroups = () => {
  const {
    autosizeColumns,
    draftRows,
    gridProps,
    handleDragEnd,
    isFilteredOrSorted,
    isReorderMode,
    setDraftRows,
  } = useReorderDataGrid<CatalogModifierGroup>();

  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const locale = useLocale();

  const tCatalog = useTranslations("catalog");
  const tMenus = useTranslations("menus");

  const scopeLabel = useCatalogScopeLabel(autosizeColumns);

  const {
    data: { data: fetchedRows } = { data: [] },
    isValidating,
    mutate,
  } = useSWR<CatalogModifierGroupListResponse>(MODIFIER_GROUPS_URL, {
    onSuccess: autosizeColumns,
  });

  const brandRows = useMemo(
    () => fetchedRows.filter(isBrandGroup),
    [fetchedRows],
  );

  const rows = draftRows ?? fetchedRows;
  const hasReorderChanges =
    !!draftRows &&
    draftRows.some(({ id }, index) => id !== brandRows[index]?.id);

  const isReorderDisabled = brandRows.length < 2 || isFilteredOrSorted;

  const handleEnterReorderMode = useCallback(() => {
    setDraftRows(brandRows);
    autosizeColumns();
  }, [autosizeColumns, brandRows, setDraftRows]);

  const handleSaveReorder = useCallback(() => {
    if (!draftRows) return;

    setDialog({
      content: (
        <DialogContentText>
          {tCatalog.rich("modifierGroups.actions.reorderGroup.save.confirm", {
            bold: (chunks) => <strong>{chunks}</strong>,
          })}
        </DialogContentText>
      ),
      onConfirm: async () => {
        try {
          await fetcher(`${MODIFIER_GROUPS_URL}/reorder`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ids: draftRows.map(({ id }) => id) }),
          });

          const data = [
            ...draftRows,
            ...fetchedRows.filter((row) => !isBrandGroup(row)),
          ];
          mutate({ data, total: data.length });
          setDraftRows(null);
          autosizeColumns();

          enqueueSnackbar(
            tCatalog("modifierGroups.actions.reorderGroup.save.success"),
            { variant: "success" },
          );
        } catch (error) {
          enqueueSnackbar(getErrorMessage(error), { variant: "error" });
        }
      },
      open: true,
      title: tCatalog("modifierGroups.actions.reorderGroup.save.label"),
    });
  }, [
    autosizeColumns,
    draftRows,
    fetchedRows,
    mutate,
    setDialog,
    tCatalog,
    setDraftRows,
  ]);

  const handleCancelReorder = () => setDraftRows(null);

  const handleGroupDialog = useCallback(
    (group?: CatalogModifierGroup) =>
      setDialog({
        content: <CatalogModifierGroupDialog group={group} mutate={mutate} />,
        formId: "catalog-modifier-group-form",
        open: true,
        title: tCatalog(
          group
            ? "modifierGroups.actions.updateGroup.title"
            : "modifierGroups.actions.createGroup.title",
        ),
      }),
    [mutate, setDialog, tCatalog],
  );

  const handleImportCsv = useCallback(
    (kind: "modifier-groups" | "modifiers") =>
      setDialog({
        content: (
          <ImportCsvDialog
            basePath="/api/catalog/imports"
            hint={tCatalog(`imports.${kind}.hint`)}
            kind={kind}
            mutate={mutate}
          />
        ),
        formId: "import-csv-form",
        maxWidth: "md",
        open: true,
        title: tCatalog(`imports.${kind}.title`),
      }),
    [mutate, setDialog, tCatalog],
  );

  const handleDeleteGroup = useCallback(
    ({ displayName, id }: CatalogModifierGroup) => {
      const name = localize(displayName, locale);

      setDialog({
        content: (
          <DialogContentText>
            {tCatalog.rich("modifierGroups.actions.deleteGroup.confirm", {
              bold: (chunks) => <strong>{chunks}</strong>,
              name,
            })}
          </DialogContentText>
        ),
        onConfirm: async () => {
          try {
            await fetcher(`${MODIFIER_GROUPS_URL}/${id}`, { method: "DELETE" });

            enqueueSnackbar(
              tCatalog("modifierGroups.actions.deleteGroup.success", { name }),
              { variant: "success" },
            );
          } catch (error) {
            enqueueSnackbar(getErrorMessage(error), { variant: "error" });
          }

          mutate();
        },
        open: true,
        title: tCatalog("modifierGroups.actions.deleteGroup.title"),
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
            headerName: tCatalog("modifierGroups.actions.label"),
            renderCell: ({
              row,
            }: GridRenderCellParams<CatalogModifierGroup>) => (
              <ActionsStack direction="row">
                <Tooltip
                  title={tCatalog("modifierGroups.actions.viewModifiers.title")}
                >
                  <IconButton
                    href={`${MODIFIER_GROUPS_PATH}/${row.id}`}
                    size="small"
                  >
                    <Checklist fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip
                  title={tCatalog("modifierGroups.actions.updateGroup.title")}
                >
                  <IconButton
                    onClick={() => handleGroupDialog(row)}
                    size="small"
                  >
                    <Edit fontSize="small" />
                  </IconButton>
                </Tooltip>
                {row.ownerOrganizationId !== null && (
                  <PromoteButton
                    kind="modifierGroup"
                    mutate={mutate}
                    name={localize(row.displayName, locale)}
                    resourceUrl={`${MODIFIER_GROUPS_URL}/${row.id}`}
                  />
                )}
                <AuditLogButton resourceId={row.id} />
                <Tooltip
                  title={tCatalog("modifierGroups.actions.deleteGroup.title")}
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
        valueGetter: (_value: unknown, row: CatalogModifierGroup) =>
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
        renderCell: ({
          value,
        }: GridRenderCellParams<
          CatalogModifierGroup,
          CatalogModifierGroup["maxSelectionCount"]
        >) => value ?? tMenus("modifierGroups.maxSelectionCount.unlimited"),
        type: "number",
      },
      {
        field: "ownerOrganizationId",
        headerName: tCatalog("sections.scope.label"),
        valueGetter: (value: CatalogModifierGroup["ownerOrganizationId"]) =>
          scopeLabel(value),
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
      mutate,
      scopeLabel,
      tCatalog,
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
              {tCatalog("modifierGroups.actions.reorderGroup.cancel.label")}
            </Button>
            <Button
              disabled={!hasReorderChanges}
              onClick={handleSaveReorder}
              size="small"
              startIcon={<Save />}
              variant="contained"
            >
              {tCatalog("modifierGroups.actions.reorderGroup.save.label")}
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
              {tCatalog("modifierGroups.actions.createGroup.title")}
            </Button>
            <Button
              onClick={() => handleImportCsv("modifier-groups")}
              size="small"
              startIcon={<UploadFile />}
              variant="outlined"
            >
              {tCatalog("imports.modifier-groups.title")}
            </Button>
            <Button
              onClick={() => handleImportCsv("modifiers")}
              size="small"
              startIcon={<UploadFile />}
              variant="outlined"
            >
              {tCatalog("imports.modifiers.title")}
            </Button>
            <Button
              disabled={isReorderDisabled}
              onClick={handleEnterReorderMode}
              size="small"
              startIcon={<Sort />}
              variant="outlined"
            >
              {tCatalog("modifierGroups.actions.reorderGroup.title")}
            </Button>
          </>
        )}
      </ToolbarStack>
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

export default CatalogModifierGroups;
