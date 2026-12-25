"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useCallback, useMemo } from "react";
import useSWR from "swr";

import CatalogModifierDialog from "./CatalogModifierDialog";
import ServingTemperaturesDialog from "./ServingTemperaturesDialog";

import AuditLogButton from "@/components/AuditLogButton";
import DataGrid from "@/components/DataGrid";
import { renderEmptyableCell } from "@/components/EmptyCell";
import { DragHandle } from "@/components/Sortable";

import { DragDropProvider } from "@dnd-kit/react";

import { useReorderDataGrid } from "@/hooks/useReorderDataGrid";

import {
  Add,
  Cancel,
  Delete,
  DeviceThermostat,
  Edit,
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
import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { servingTemperatureValues } from "@/types/api";
import type {
  CatalogModifier,
  CatalogModifierListResponse,
} from "@/types/catalog";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";
import { localize } from "@/utils/locale";

const MODIFIERS_URL = "/api/catalog/modifiers";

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

interface CatalogModifiersProps {
  catalogModifierGroupId: string;
}

const CatalogModifiers = ({
  catalogModifierGroupId,
}: CatalogModifiersProps) => {
  const {
    autosizeColumns,
    draftRows,
    gridProps,
    handleDragEnd,
    isFilteredOrSorted,
    isReorderMode,
    setDraftRows,
  } = useReorderDataGrid<CatalogModifier>();

  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const locale = useLocale();

  const tCatalog = useTranslations("catalog");
  const tCommon = useTranslations("common");
  const tMenus = useTranslations("menus");

  const groupModifiersUrl = `/api/catalog/modifier-groups/${catalogModifierGroupId}/modifiers`;

  const {
    data: { data: fetchedRows } = { data: [] },
    isValidating,
    mutate,
  } = useSWR<CatalogModifierListResponse>(groupModifiersUrl, {
    onSuccess: autosizeColumns,
  });

  const rows = draftRows ?? fetchedRows;
  const hasReorderChanges =
    !!draftRows &&
    draftRows.some(({ id }, index) => id !== fetchedRows[index]?.id);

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
          {tCatalog.rich("modifiers.actions.reorderModifier.save.confirm", {
            bold: (chunks) => <strong>{chunks}</strong>,
          })}
        </DialogContentText>
      ),
      onConfirm: async () => {
        try {
          await fetcher(`${groupModifiersUrl}/reorder`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ids: draftRows.map(({ id }) => id) }),
          });

          mutate({ data: draftRows, total: draftRows.length });
          setDraftRows(null);
          autosizeColumns();

          enqueueSnackbar(
            tCatalog("modifiers.actions.reorderModifier.save.success"),
            { variant: "success" },
          );
        } catch (error) {
          enqueueSnackbar(getErrorMessage(error), { variant: "error" });
        }
      },
      open: true,
      title: tCatalog("modifiers.actions.reorderModifier.save.label"),
    });
  }, [
    autosizeColumns,
    draftRows,
    groupModifiersUrl,
    mutate,
    setDialog,
    tCatalog,
    setDraftRows,
  ]);

  const handleCancelReorder = () => setDraftRows(null);

  const handleModifierDialog = useCallback(
    (modifier?: CatalogModifier) =>
      setDialog({
        content: (
          <CatalogModifierDialog
            catalogModifierGroupId={catalogModifierGroupId}
            modifier={modifier}
            mutate={mutate}
          />
        ),
        formId: "catalog-modifier-form",
        open: true,
        title: tCatalog(
          modifier
            ? "modifiers.actions.updateModifier.title"
            : "modifiers.actions.createModifier.title",
        ),
      }),
    [catalogModifierGroupId, mutate, setDialog, tCatalog],
  );

  const handleServingTemperaturesDialog = () =>
    setDialog({
      content: (
        <ServingTemperaturesDialog modifiers={fetchedRows} mutate={mutate} />
      ),
      formId: "serving-temperatures-form",
      open: true,
      title: tCatalog("modifiers.actions.updateServingTemperatures.title"),
    });

  const handleDeleteModifier = useCallback(
    ({ displayName, id }: CatalogModifier) => {
      const name = localize(displayName, locale);

      setDialog({
        content: (
          <DialogContentText>
            {tCatalog.rich("modifiers.actions.deleteModifier.confirm", {
              bold: (chunks) => <strong>{chunks}</strong>,
              name,
            })}
          </DialogContentText>
        ),
        onConfirm: async () => {
          try {
            await fetcher(`${MODIFIERS_URL}/${id}`, { method: "DELETE" });

            enqueueSnackbar(
              tCatalog("modifiers.actions.deleteModifier.success", { name }),
              { variant: "success" },
            );
          } catch (error) {
            enqueueSnackbar(getErrorMessage(error), { variant: "error" });
          }

          mutate();
        },
        open: true,
        title: tCatalog("modifiers.actions.deleteModifier.title"),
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
            headerName: tCatalog("modifiers.actions.label"),
            renderCell: ({ row }: GridRenderCellParams<CatalogModifier>) => (
              <ActionsStack direction="row">
                <Tooltip
                  title={tCatalog("modifiers.actions.updateModifier.title")}
                >
                  <IconButton
                    onClick={() => handleModifierDialog(row)}
                    size="small"
                  >
                    <Edit fontSize="small" />
                  </IconButton>
                </Tooltip>
                <AuditLogButton resourceId={row.id} />
                <Tooltip
                  title={tCatalog("modifiers.actions.deleteModifier.title")}
                >
                  <IconButton
                    color="error"
                    onClick={() => handleDeleteModifier(row)}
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
        headerName: tMenus("modifiers.displayName.label"),
        valueGetter: (_value: unknown, row: CatalogModifier) =>
          localize(row.displayName, locale),
      },
      {
        field: "priceAdjustment",
        headerName: `${tCatalog("modifiers.priceAdjustment.label")} ${tCommon("optional")}`,
        renderCell: renderEmptyableCell,
        type: "number",
        valueFormatter: (value: number | null) =>
          value == null ? "" : format.number(value),
        valueGetter: (value: CatalogModifier["priceAdjustment"]) =>
          value == null ? null : Number(value),
      },
      {
        field: "servingTemperatures",
        headerName: `${tMenus("items.servingTemperatures.label")} ${tCommon("optional")}`,
        renderCell: renderEmptyableCell,
        sortable: false,
        valueGetter: (value: CatalogModifier["servingTemperatures"]) =>
          servingTemperatureValues
            .filter((temperature) => value?.includes(temperature))
            .map((temperature) =>
              tMenus(`items.servingTemperatures.options.${temperature}`),
            )
            .join(tCommon("delimiter")),
      },
      {
        field: "cupSize",
        headerName: `${tCatalog("modifiers.cupSize.label")} ${tCommon("optional")}`,
        renderCell: renderEmptyableCell,
        valueGetter: (value: CatalogModifier["cupSize"]) =>
          value && tCatalog(`modifiers.cupSize.options.${value}`),
      },
      {
        field: "cupSeal",
        headerName: `${tCatalog("modifiers.cupSeal.label")} ${tCommon("optional")}`,
        renderCell: renderEmptyableCell,
        valueGetter: (value: CatalogModifier["cupSeal"]) =>
          value && tCatalog(`modifiers.cupSeal.options.${value}`),
      },
      {
        field: "customerProvidedCup",
        headerName: tCatalog("modifiers.customerProvidedCup.label"),
        type: "boolean",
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
      handleDeleteModifier,
      handleModifierDialog,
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
              {tCatalog("modifiers.actions.reorderModifier.cancel.label")}
            </Button>
            <Button
              disabled={!hasReorderChanges}
              onClick={handleSaveReorder}
              size="small"
              startIcon={<Save />}
              variant="contained"
            >
              {tCatalog("modifiers.actions.reorderModifier.save.label")}
            </Button>
          </>
        ) : (
          <>
            <Button
              onClick={() => handleModifierDialog()}
              size="small"
              startIcon={<Add />}
              variant="contained"
            >
              {tCatalog("modifiers.actions.createModifier.title")}
            </Button>
            <Button
              disabled={isReorderDisabled}
              onClick={handleEnterReorderMode}
              size="small"
              startIcon={<Sort />}
              variant="outlined"
            >
              {tCatalog("modifiers.actions.reorderModifier.title")}
            </Button>
            <Button
              disabled={!fetchedRows.length}
              onClick={handleServingTemperaturesDialog}
              size="small"
              startIcon={<DeviceThermostat />}
              variant="outlined"
            >
              {tCatalog("modifiers.actions.updateServingTemperatures.title")}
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

export default CatalogModifiers;
