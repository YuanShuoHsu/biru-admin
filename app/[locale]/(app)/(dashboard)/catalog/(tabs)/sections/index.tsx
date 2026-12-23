"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useCallback, useMemo, useState } from "react";
import useSWR from "swr";

import PromoteButton from "../../PromoteButton";
import CatalogSectionDialog from "./CatalogSectionDialog";

import AuditLogButton from "@/components/AuditLogButton";
import DataGrid from "@/components/DataGrid";
import { renderEmptyableCell } from "@/components/EmptyCell";
import ImportCsvDialog from "@/components/ImportCsvDialog";
import { DragHandle, Sortable } from "@/components/Sortable";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from "@/constants/pagination";

import { arrayMove } from "@dnd-kit/helpers";
import { DragDropProvider, type DragEndEvent } from "@dnd-kit/react";
import { isSortableOperation } from "@dnd-kit/react/sortable";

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
  CatalogSection,
  CatalogSectionListResponse,
} from "@/types/catalog";
import type { ToolbarMode } from "@/types/dataGrid";

import { isFilteredOrSorted } from "@/utils/dataGrid";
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
  const [toolbarMode, setToolbarMode] = useState<ToolbarMode>(null);
  const isReorderMode = toolbarMode === "reorder";
  const [draftRows, setDraftRows] = useState<CatalogSection[] | null>(null);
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

  const {
    data: { data: fetchedRows } = { data: [] },
    isValidating,
    mutate,
  } = useSWR<CatalogSectionListResponse>(SECTIONS_URL, {
    onSuccess: () => {
      setTimeout(() => {
        apiRef.current?.autosizeColumns(autosizeOptions);
      }, 0);
    },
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

  const isReorderDisabled =
    brandRows.length < 2 || isFilteredOrSorted(filterModel, sortModel);

  const handleEnterReorderMode = useCallback(() => {
    setDraftRows(brandRows);
    setToolbarMode("reorder");
    setTimeout(() => apiRef.current?.autosizeColumns(autosizeOptions), 0);
  }, [apiRef, brandRows]);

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
          setToolbarMode(null);

          setTimeout(() => apiRef.current?.autosizeColumns(autosizeOptions), 0);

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
  }, [apiRef, draftRows, fetchedRows, mutate, setDialog, tCatalog]);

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
          tCatalog(
            value === null
              ? "sections.scope.brand"
              : "sections.scope.exclusive",
          ),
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

export default CatalogSections;
