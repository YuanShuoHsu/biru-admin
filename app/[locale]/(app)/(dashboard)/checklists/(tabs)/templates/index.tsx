"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useCallback, useMemo } from "react";
import useSWR from "swr";

import ChecklistTemplateDialog from "./ChecklistTemplateDialog";
import StoreSettingDialog from "./StoreSettingDialog";

import DataGrid from "@/components/DataGrid";
import { DragHandle } from "@/components/Sortable";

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

import type { ChecklistTemplate } from "@/types/checklists";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

const ActionsStack = styled(Stack)(({ theme }) => ({
  height: "100%",
  alignItems: "center",
  gap: theme.spacing(0.5),
}));

const ToolbarStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(1),
}));

interface ChecklistTemplatesProps {
  closed?: boolean;
  organizationSlug?: string;
}

const ChecklistTemplates = ({
  closed = false,
  organizationSlug,
}: ChecklistTemplatesProps) => {
  const {
    autosizeColumns,
    draftRows,
    gridProps,
    handleDragEnd,
    isFilteredOrSorted,
    isReorderMode,
    setDraftRows,
  } = useReorderDataGrid<ChecklistTemplate>();

  const { setDialog } = useDialogStore((state) => state);

  const tCommon = useTranslations("common");
  const tChecklists = useTranslations("checklists.templates");

  const templatesUrl = organizationSlug
    ? `/api/organizations/${organizationSlug}/checklists/templates`
    : "/api/checklist-templates";

  const {
    data: fetchedRows = [],
    isValidating,
    mutate,
  } = useSWR<ChecklistTemplate[]>(templatesUrl, {
    onSuccess: autosizeColumns,
  });

  const rows = draftRows ?? fetchedRows;

  const isBrandInStore = useCallback(
    ({ organizationId }: ChecklistTemplate) =>
      !!organizationSlug && !organizationId,
    [organizationSlug],
  );
  const ownRows = fetchedRows.filter((row) => !isBrandInStore(row));
  const hasReorderChanges = !!draftRows?.some(
    ({ id }, index) => id !== ownRows[index]?.id,
  );

  const isReorderDisabled = closed || ownRows.length < 2 || isFilteredOrSorted;

  const handleEnterReorderMode = () => {
    setDraftRows(ownRows);
    autosizeColumns();
  };

  const handleSaveReorder = useCallback(() => {
    setDialog({
      content: (
        <DialogContentText>
          {tChecklists.rich("actions.reorder.save.confirm", {
            bold: (chunks) => <strong>{chunks}</strong>,
          })}
        </DialogContentText>
      ),
      onConfirm: async () => {
        try {
          await fetcher(`${templatesUrl}/reorder`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ids: rows.map(({ id }) => id) }),
          });

          mutate([...fetchedRows.filter(isBrandInStore), ...rows]);
          setDraftRows(null);
          autosizeColumns();

          enqueueSnackbar(tChecklists("actions.reorder.save.success"), {
            variant: "success",
          });
        } catch (error) {
          enqueueSnackbar(getErrorMessage(error), { variant: "error" });
        }
      },
      open: true,
      title: tChecklists("actions.reorder.save.label"),
    });
  }, [
    autosizeColumns,
    fetchedRows,
    isBrandInStore,
    mutate,
    rows,
    setDialog,
    tChecklists,
    templatesUrl,
    setDraftRows,
  ]);

  const handleCancelReorder = () => setDraftRows(null);

  const handleTemplateDialog = useCallback(
    (template?: ChecklistTemplate) =>
      setDialog({
        content: (
          <ChecklistTemplateDialog
            mutate={mutate}
            template={template}
            templatesUrl={templatesUrl}
          />
        ),
        formId: "checklist-template-form",
        open: true,
        title: tChecklists(
          template ? "actions.update.title" : "actions.create.title",
        ),
      }),
    [mutate, setDialog, tChecklists, templatesUrl],
  );

  const handleStoreSetting = useCallback(
    (template: ChecklistTemplate) =>
      setDialog({
        content: (
          <StoreSettingDialog
            mutate={mutate}
            template={template}
            templatesUrl={templatesUrl}
          />
        ),
        formId: "checklist-store-setting-form",
        open: true,
        title: tCommon("titleWithTarget", {
          target: template.name,
          title: tChecklists("actions.updateStoreSetting.title"),
        }),
      }),
    [mutate, setDialog, tChecklists, tCommon, templatesUrl],
  );

  const handleRemove = useCallback(
    ({ id, name }: ChecklistTemplate) =>
      setDialog({
        content: (
          <DialogContentText>
            {tChecklists.rich(
              organizationSlug
                ? "actions.remove.confirm"
                : "brand.removeConfirm",
              {
                bold: (chunks) => <strong>{chunks}</strong>,
                name,
              },
            )}
          </DialogContentText>
        ),
        onConfirm: async () => {
          try {
            await fetcher(`${templatesUrl}/${id}`, { method: "DELETE" });

            enqueueSnackbar(tChecklists("actions.remove.success"), {
              variant: "success",
            });
          } finally {
            await mutate();
          }
        },
        open: true,
        title: tChecklists("actions.remove.title"),
      }),
    [mutate, organizationSlug, setDialog, tChecklists, templatesUrl],
  );

  const columns = useMemo<GridColDef[]>(
    () => [
      isReorderMode
        ? {
            disableColumnMenu: true,
            field: "reorder",
            filterable: false,
            headerName: tChecklists("reorder"),
            renderCell: () => <DragHandle />,
            resizable: false,
            sortable: false,
          }
        : {
            disableColumnMenu: true,
            disableExport: true,
            field: "actions",
            filterable: false,
            headerName: tChecklists("actions.label"),
            renderCell: ({ row }: GridRenderCellParams<ChecklistTemplate>) =>
              isBrandInStore(row) ? (
                <ActionsStack direction="row">
                  <Tooltip
                    title={tChecklists("actions.updateStoreSetting.title")}
                  >
                    <span>
                      <IconButton
                        aria-label={tChecklists(
                          "actions.updateStoreSetting.title",
                        )}
                        disabled={closed}
                        onClick={() => handleStoreSetting(row)}
                        size="small"
                      >
                        <Edit fontSize="small" />
                      </IconButton>
                    </span>
                  </Tooltip>
                </ActionsStack>
              ) : (
                <ActionsStack direction="row">
                  <Tooltip title={tChecklists("actions.update.title")}>
                    <span>
                      <IconButton
                        aria-label={tChecklists("actions.update.title")}
                        disabled={closed}
                        onClick={() => handleTemplateDialog(row)}
                        size="small"
                      >
                        <Edit fontSize="small" />
                      </IconButton>
                    </span>
                  </Tooltip>
                  <Tooltip title={tChecklists("actions.remove.title")}>
                    <span>
                      <IconButton
                        aria-label={tChecklists("actions.remove.title")}
                        color="error"
                        disabled={closed}
                        onClick={() => handleRemove(row)}
                        size="small"
                      >
                        <Delete fontSize="small" />
                      </IconButton>
                    </span>
                  </Tooltip>
                </ActionsStack>
              ),
            resizable: false,
            sortable: false,
          },
      { field: "name", headerName: tChecklists("name") },
      ...(organizationSlug
        ? [
            {
              field: "organizationId",
              headerName: tChecklists("source.label"),
              valueGetter: (value: ChecklistTemplate["organizationId"]) =>
                tChecklists(value ? "source.store" : "source.brand"),
            },
          ]
        : []),
      {
        field: "timing",
        headerName: tChecklists("timing.label"),
        valueFormatter: (value: ChecklistTemplate["timing"]) =>
          tChecklists(`timing.${value}`),
      },
      { field: "enabled", headerName: tChecklists("enabled"), type: "boolean" },
      {
        field: "items",
        headerName: tChecklists("items.label"),
        valueGetter: (value: ChecklistTemplate["items"]) =>
          value
            .filter(({ excluded }) => !excluded)
            .map(({ label }) => label)
            .join(tCommon("delimiter")),
      },
    ],
    [
      closed,
      handleRemove,
      handleStoreSetting,
      handleTemplateDialog,
      isBrandInStore,
      isReorderMode,
      organizationSlug,
      tChecklists,
      tCommon,
    ],
  );

  return (
    <>
      {!organizationSlug && (
        <Alert severity="info">{tChecklists("brand.hint")}</Alert>
      )}
      <ToolbarStack direction="row">
        {isReorderMode ? (
          <>
            <Button
              onClick={handleCancelReorder}
              size="small"
              startIcon={<Cancel />}
              variant="outlined"
            >
              {tChecklists("actions.reorder.cancel.label")}
            </Button>
            <Button
              disabled={!hasReorderChanges}
              onClick={handleSaveReorder}
              size="small"
              startIcon={<Save />}
              variant="contained"
            >
              {tChecklists("actions.reorder.save.label")}
            </Button>
          </>
        ) : (
          <>
            <Button
              disabled={closed}
              onClick={() => handleTemplateDialog()}
              size="small"
              startIcon={<Add />}
              variant="contained"
            >
              {tChecklists("actions.create.title")}
            </Button>
            <Button
              disabled={isReorderDisabled}
              onClick={handleEnterReorderMode}
              size="small"
              startIcon={<Sort />}
              variant="outlined"
            >
              {tChecklists("actions.reorder.title")}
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

export default ChecklistTemplates;
