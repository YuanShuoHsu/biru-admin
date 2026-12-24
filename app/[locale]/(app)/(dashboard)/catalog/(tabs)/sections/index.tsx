"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useCallback, useMemo } from "react";
import useSWR from "swr";

import PromoteButton from "../../PromoteButton";
import CatalogSectionDialog from "./CatalogSectionDialog";

import AuditLogButton from "@/components/AuditLogButton";
import DataGrid from "@/components/DataGrid";
import { renderEmptyableCell } from "@/components/EmptyCell";
import ImportCsvDialog from "@/components/ImportCsvDialog";
import { DragHandle } from "@/components/Sortable";

import { DragDropProvider } from "@dnd-kit/react";

import { useCatalogScopeLabel } from "@/hooks/useCatalogScopeLabel";
import { useReorderDataGrid } from "@/hooks/useReorderDataGrid";

import {
  Add,
  Cancel,
  Delete,
  Edit,
  ListAlt,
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
  CatalogSection,
  CatalogSectionListResponse,
} from "@/types/catalog";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";
import { localize } from "@/utils/locale";

const SECTIONS_URL = "/api/catalog/sections";
const SECTIONS_PATH = "/catalog/sections";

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

const isBrandSection = ({ ownerOrganizationId }: CatalogSection) =>
  ownerOrganizationId === null;

const CatalogSections = () => {
  const {
    autosizeColumns,
    draftRows,
    gridProps,
    handleDragEnd,
    isFilteredOrSorted,
    isReorderMode,
    setDraftRows,
  } = useReorderDataGrid<CatalogSection>();

  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const locale = useLocale();

  const tCatalog = useTranslations("catalog");
  const tCommon = useTranslations("common");

  const scopeLabel = useCatalogScopeLabel(autosizeColumns);

  const {
    data: { data: fetchedRows } = { data: [] },
    isValidating,
    mutate,
  } = useSWR<CatalogSectionListResponse>(SECTIONS_URL, {
    onSuccess: autosizeColumns,
  });

  const brandRows = useMemo(
    () => fetchedRows.filter(isBrandSection),
    [fetchedRows],
  );

  const rows = draftRows ?? fetchedRows;
  const hasReorderChanges =
    !!draftRows &&
    draftRows.some(({ id }, index) => id !== brandRows[index]?.id);

  const sectionNames = useMemo(
    () =>
      new Map(fetchedRows.map(({ id, name }) => [id, localize(name, locale)])),
    [fetchedRows, locale],
  );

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
          {tCatalog.rich("sections.actions.reorderSection.save.confirm", {
            bold: (chunks) => <strong>{chunks}</strong>,
          })}
        </DialogContentText>
      ),
      onConfirm: async () => {
        try {
          await fetcher(`${SECTIONS_URL}/reorder`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ids: draftRows.map(({ id }) => id) }),
          });

          const data = [
            ...draftRows,
            ...fetchedRows.filter((row) => !isBrandSection(row)),
          ];
          mutate({ data, total: data.length });
          setDraftRows(null);
          autosizeColumns();

          enqueueSnackbar(
            tCatalog("sections.actions.reorderSection.save.success"),
            { variant: "success" },
          );
        } catch (error) {
          enqueueSnackbar(getErrorMessage(error), { variant: "error" });
        }
      },
      open: true,
      title: tCatalog("sections.actions.reorderSection.save.label"),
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

  const handleSectionDialog = useCallback(
    (section?: CatalogSection) =>
      setDialog({
        content: (
          <CatalogSectionDialog
            mutate={mutate}
            section={section}
            sections={fetchedRows}
          />
        ),
        formId: "catalog-section-form",
        open: true,
        title: tCatalog(
          section
            ? "sections.actions.updateSection.title"
            : "sections.actions.createSection.title",
        ),
      }),
    [fetchedRows, mutate, setDialog, tCatalog],
  );

  const handleImportCsv = useCallback(
    (kind: "sections" | "items") =>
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

  const handleDeleteSection = useCallback(
    ({ id, name }: CatalogSection) => {
      const displayName = localize(name, locale);

      setDialog({
        content: (
          <DialogContentText>
            {tCatalog.rich("sections.actions.deleteSection.confirm", {
              bold: (chunks) => <strong>{chunks}</strong>,
              name: displayName,
            })}
          </DialogContentText>
        ),
        onConfirm: async () => {
          try {
            await fetcher(`${SECTIONS_URL}/${id}`, { method: "DELETE" });

            enqueueSnackbar(
              tCatalog("sections.actions.deleteSection.success", {
                name: displayName,
              }),
              { variant: "success" },
            );
          } catch (error) {
            enqueueSnackbar(getErrorMessage(error), { variant: "error" });
          }

          mutate();
        },
        open: true,
        title: tCatalog("sections.actions.deleteSection.title"),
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
            headerName: tCatalog("sections.actions.label"),
            renderCell: ({ row }: GridRenderCellParams<CatalogSection>) => (
              <ActionsStack direction="row">
                <Tooltip title={tCatalog("sections.actions.viewItems.title")}>
                  <IconButton href={`${SECTIONS_PATH}/${row.id}`} size="small">
                    <ListAlt fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip
                  title={tCatalog("sections.actions.updateSection.title")}
                >
                  <IconButton
                    onClick={() => handleSectionDialog(row)}
                    size="small"
                  >
                    <Edit fontSize="small" />
                  </IconButton>
                </Tooltip>
                {row.ownerOrganizationId !== null && (
                  <PromoteButton
                    kind="section"
                    mutate={mutate}
                    name={localize(row.name, locale)}
                    resourceUrl={`${SECTIONS_URL}/${row.id}`}
                  />
                )}
                <AuditLogButton resourceId={row.id} />
                <Tooltip
                  title={tCatalog("sections.actions.deleteSection.title")}
                >
                  <IconButton
                    color="error"
                    onClick={() => handleDeleteSection(row)}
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
        field: "name",
        headerName: tCatalog("sections.name.label"),
        valueGetter: (_value: unknown, row: CatalogSection) =>
          localize(row.name, locale),
      },
      {
        field: "parentCatalogSectionId",
        headerName: tCatalog("sections.parent.label"),
        renderCell: renderEmptyableCell,
        valueGetter: (value: CatalogSection["parentCatalogSectionId"]) =>
          value && sectionNames.get(value),
      },
      {
        field: "ownerOrganizationId",
        headerName: tCatalog("sections.scope.label"),
        valueGetter: (value: CatalogSection["ownerOrganizationId"]) =>
          scopeLabel(value),
      },
      {
        field: "staffBenefit",
        headerName: `${tCatalog("sections.staffBenefit.label")} ${tCommon("optional")}`,
        renderCell: renderEmptyableCell,
        valueGetter: (value: CatalogSection["staffBenefit"]) =>
          value && tCatalog(`sections.staffBenefit.options.${value}`),
      },
      {
        field: "description",
        headerName: `${tCatalog("sections.description.label")} ${tCommon("optional")}`,
        maxWidth: 320,
        renderCell: renderEmptyableCell,
        valueGetter: (_value: unknown, row: CatalogSection) =>
          localize(row.description, locale),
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
      handleDeleteSection,
      handleSectionDialog,
      isReorderMode,
      locale,
      mutate,
      sectionNames,
      scopeLabel,
      tCatalog,
      tCommon,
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
              {tCatalog("sections.actions.reorderSection.cancel.label")}
            </Button>
            <Button
              disabled={!hasReorderChanges}
              onClick={handleSaveReorder}
              size="small"
              startIcon={<Save />}
              variant="contained"
            >
              {tCatalog("sections.actions.reorderSection.save.label")}
            </Button>
          </>
        ) : (
          <>
            <Button
              onClick={() => handleSectionDialog()}
              size="small"
              startIcon={<Add />}
              variant="contained"
            >
              {tCatalog("sections.actions.createSection.title")}
            </Button>
            <Button
              onClick={() => handleImportCsv("sections")}
              size="small"
              startIcon={<UploadFile />}
              variant="outlined"
            >
              {tCatalog("imports.sections.title")}
            </Button>
            <Button
              onClick={() => handleImportCsv("items")}
              size="small"
              startIcon={<UploadFile />}
              variant="outlined"
            >
              {tCatalog("imports.items.title")}
            </Button>
            <Button
              disabled={isReorderDisabled}
              onClick={handleEnterReorderMode}
              size="small"
              startIcon={<Sort />}
              variant="outlined"
            >
              {tCatalog("sections.actions.reorderSection.title")}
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

export default CatalogSections;
