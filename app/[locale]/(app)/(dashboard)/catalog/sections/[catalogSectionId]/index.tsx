"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useCallback, useMemo, useState } from "react";
import useSWR from "swr";

import PromoteButton from "../../PromoteButton";
import CatalogItemDialog from "./CatalogItemDialog";

import AuditLogButton from "@/components/AuditLogButton";
import DataGrid from "@/components/DataGrid";
import { renderEmptyableCell } from "@/components/EmptyCell";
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
  LunchDining,
  Save,
  Sort,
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
  CatalogItem,
  CatalogItemListResponse,
  CatalogItemListRow,
} from "@/types/catalog";
import type { ToolbarMode } from "@/types/dataGrid";

import { isFilteredOrSorted } from "@/utils/dataGrid";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";
import { localize } from "@/utils/locale";

const ITEMS_URL = "/api/catalog/items";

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

interface CatalogSectionItemsProps {
  catalogSectionId: string;
}

const CatalogSectionItems = ({
  catalogSectionId,
}: CatalogSectionItemsProps) => {
  const [toolbarMode, setToolbarMode] = useState<ToolbarMode>(null);
  const isReorderMode = toolbarMode === "reorder";
  const [draftRows, setDraftRows] = useState<CatalogItemListRow[] | null>(null);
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

  const sectionItemsUrl = `/api/catalog/sections/${catalogSectionId}/items`;

  const {
    data: { data: fetchedRows } = { data: [] },
    isValidating,
    mutate,
  } = useSWR<CatalogItemListResponse>(sectionItemsUrl, {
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
          {tCatalog.rich("items.actions.reorderItem.save.confirm", {
            bold: (chunks) => <strong>{chunks}</strong>,
          })}
        </DialogContentText>
      ),
      onConfirm: async () => {
        try {
          await fetcher(`${sectionItemsUrl}/reorder`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ids: draftRows.map(({ id }) => id) }),
          });

          mutate({ data: draftRows, total: draftRows.length });
          setDraftRows(null);
          setToolbarMode(null);

          setTimeout(() => apiRef.current?.autosizeColumns(autosizeOptions), 0);

          enqueueSnackbar(tCatalog("items.actions.reorderItem.save.success"), {
            variant: "success",
          });
        } catch (error) {
          enqueueSnackbar(getErrorMessage(error), { variant: "error" });
        }
      },
      open: true,
      title: tCatalog("items.actions.reorderItem.save.label"),
    });
  }, [apiRef, draftRows, mutate, sectionItemsUrl, setDialog, tCatalog]);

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

  const handleItemDialog = useCallback(
    (item?: CatalogItem) =>
      setDialog({
        content: (
          <CatalogItemDialog
            catalogSectionId={catalogSectionId}
            item={item}
            mutate={mutate}
          />
        ),
        formId: "catalog-item-form",
        open: true,
        title: tCatalog(
          item
            ? "items.actions.updateItem.title"
            : "items.actions.createItem.title",
        ),
      }),
    [catalogSectionId, mutate, setDialog, tCatalog],
  );

  const handleDeleteItem = useCallback(
    ({ id, name }: CatalogItem) => {
      const displayName = localize(name, locale);

      setDialog({
        content: (
          <DialogContentText>
            {tCatalog.rich("items.actions.deleteItem.confirm", {
              bold: (chunks) => <strong>{chunks}</strong>,
              name: displayName,
            })}
          </DialogContentText>
        ),
        onConfirm: async () => {
          try {
            await fetcher(`${ITEMS_URL}/${id}`, { method: "DELETE" });

            enqueueSnackbar(
              tCatalog("items.actions.deleteItem.success", {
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
        title: tCatalog("items.actions.deleteItem.title"),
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
            headerName: tCatalog("items.actions.label"),
            renderCell: ({ row }: GridRenderCellParams<CatalogItem>) => (
              <ActionsStack direction="row">
                <Tooltip title={tCatalog("items.actions.updateItem.title")}>
                  <IconButton
                    onClick={() => handleItemDialog(row)}
                    size="small"
                  >
                    <Edit fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip
                  title={tCatalog("items.actions.viewComboGroups.title")}
                >
                  <IconButton
                    href={`/catalog/sections/${catalogSectionId}/${row.id}/combo-groups`}
                    size="small"
                  >
                    <LunchDining fontSize="small" />
                  </IconButton>
                </Tooltip>
                {row.ownerOrganizationId !== null && (
                  <PromoteButton
                    kind="item"
                    mutate={mutate}
                    name={localize(row.name, locale)}
                    resourceUrl={`${ITEMS_URL}/${row.id}`}
                  />
                )}
                <AuditLogButton resourceId={row.id} />
                <Tooltip title={tCatalog("items.actions.deleteItem.title")}>
                  <IconButton
                    color="error"
                    onClick={() => handleDeleteItem(row)}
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
        headerName: tMenus("items.name.label"),
        valueGetter: (_value: unknown, row: CatalogItem) =>
          localize(row.name, locale),
      },
      {
        field: "ownerOrganizationId",
        headerName: tCatalog("sections.scope.label"),
        valueGetter: (value: CatalogItem["ownerOrganizationId"]) =>
          tCatalog(
            value === null
              ? "sections.scope.brand"
              : "sections.scope.exclusive",
          ),
      },
      {
        field: "suggestedPrice",
        headerName: `${tCatalog("items.suggestedPrice.label")} ${tCommon("optional")}`,
        renderCell: renderEmptyableCell,
        type: "number",
        valueFormatter: (value: number | null) =>
          value == null ? "" : format.number(value),
        valueGetter: (value: CatalogItem["suggestedPrice"]) =>
          value == null ? null : Number(value),
      },
      {
        field: "priceSpecification",
        headerName: `${tCatalog("items.priceSpecification.price.label")} ${tCommon("optional")}`,
        renderCell: renderEmptyableCell,
        type: "number",
        valueFormatter: (value: number | null) =>
          value == null ? "" : format.number(value),
        valueGetter: (value: CatalogItem["priceSpecification"]) =>
          value ? Number(value.price) : null,
      },
      {
        field: "priceSpecificationValidFrom",
        headerName: `${tCatalog("items.priceSpecification.validFrom.label")} ${tCommon("optional")}`,
        renderCell: renderEmptyableCell,
        valueFormatter: (value?: string) =>
          value ? format.dateTime(new Date(value), "date") : "",
        valueGetter: (_value: unknown, row: CatalogItem) =>
          row.priceSpecification?.validFrom,
      },
      {
        field: "priceSpecificationValidThrough",
        headerName: `${tCatalog("items.priceSpecification.validThrough.label")} ${tCommon("optional")}`,
        renderCell: renderEmptyableCell,
        valueFormatter: (value?: string) =>
          value ? format.dateTime(new Date(value), "date") : "",
        valueGetter: (_value: unknown, row: CatalogItem) =>
          row.priceSpecification?.validThrough,
      },
      {
        field: "discontinued",
        headerName: tCatalog("items.discontinued.status"),
        type: "singleSelect",
        valueFormatter: (value: boolean) =>
          tCatalog(`items.discontinued.options.${value}`),
        valueOptions: [false, true].map((value) => ({
          label: tCatalog(`items.discontinued.options.${value}`),
          value,
        })),
      },
      {
        field: "drinkFactsMissing",
        headerName: tCatalog("items.drinkFacts.status"),
        renderCell: renderEmptyableCell,
        type: "singleSelect",
        valueFormatter: (value: boolean | null) =>
          value === null
            ? ""
            : tCatalog(`items.drinkFacts.missingOptions.${value}`),
        valueGetter: (value: boolean, row: CatalogItemListRow) =>
          row.servingTemperatures.length ? value : null,
        valueOptions: [true, false].map((value) => ({
          label: tCatalog(`items.drinkFacts.missingOptions.${value}`),
          value,
        })),
      },
      {
        field: "modifierGroupIds",
        headerName: tCatalog("items.modifierGroupIds.label"),
        type: "number",
        valueGetter: (value: CatalogItem["modifierGroupIds"]) => value.length,
      },
      {
        field: "addOns",
        headerName: tCatalog("items.addOns.label"),
        type: "number",
        valueGetter: (value: CatalogItem["addOns"]) => value.length,
      },
      {
        field: "description",
        headerName: `${tMenus("items.description.label")} ${tCommon("optional")}`,
        maxWidth: 320,
        renderCell: renderEmptyableCell,
        valueGetter: (_value: unknown, row: CatalogItem) =>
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
      catalogSectionId,
      format,
      handleDeleteItem,
      handleItemDialog,
      isReorderMode,
      locale,
      mutate,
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
              {tCatalog("items.actions.reorderItem.cancel.label")}
            </Button>
            <Button
              disabled={!hasReorderChanges}
              onClick={handleSaveReorder}
              size="small"
              startIcon={<Save />}
              variant="contained"
            >
              {tCatalog("items.actions.reorderItem.save.label")}
            </Button>
          </>
        ) : (
          <>
            <Button
              onClick={() => handleItemDialog()}
              size="small"
              startIcon={<Add />}
              variant="contained"
            >
              {tCatalog("items.actions.createItem.title")}
            </Button>
            <Button
              disabled={isReorderDisabled}
              onClick={handleEnterReorderMode}
              size="small"
              startIcon={<Sort />}
              variant="outlined"
            >
              {tCatalog("items.actions.reorderItem.title")}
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

export default CatalogSectionItems;
