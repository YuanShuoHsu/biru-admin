"use client";

import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useCallback, useMemo } from "react";
import useSWR from "swr";

import EquipmentDialog from "./EquipmentDialog";
import EquipmentTasksDialog from "./EquipmentTasksDialog";
import MaintenanceLogsDialog from "./MaintenanceLogsDialog";

import { toStoreDate } from "@/app/[locale]/(app)/(dashboard)/reports/definitions";

import DataGrid from "@/components/DataGrid";
import { renderEmptyableCell } from "@/components/EmptyCell";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";
import { DEFAULT_PAGE_SIZE, getPageSizeOptions } from "@/constants/pagination";

import { useDataGridQueryState } from "@/hooks/useDataGridQueryState";

import {
  Add,
  Build,
  Delete,
  Edit,
  ErrorOutlined,
  TaskAlt,
  Warning,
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
import { useGridApiRef } from "@mui/x-data-grid";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  Equipment,
  EquipmentListResponse,
  EquipmentMaintenanceTask,
} from "@/types/equipment";
import type { Organization } from "@/types/organizations";

import { getDataGridSearchParams } from "@/utils/dataGrid";
import { hasNoCountedMenuItems } from "@/utils/equipment";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

const ActionsStack = styled(Stack)(({ theme }) => ({
  height: "100%",
  alignItems: "center",
  gap: theme.spacing(1),
}));

const TaskCountStack = styled(ActionsStack)({
  width: "100%",
  justifyContent: "flex-end",
});

const ToolbarStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(2),
}));

interface EquipmentListProps {
  canCreate?: boolean;
  canDelete?: boolean;
  canMaintain?: boolean;
  canUpdate?: boolean;
  loading?: boolean;
  organization?: Organization;
  page?: number;
  pageSize?: number;
  quickFilterValue?: string;
  rowCount?: number;
  rows?: Equipment[];
}

const EquipmentList = ({
  canCreate = false,
  canDelete = false,
  canMaintain = false,
  canUpdate = false,
  loading = false,
  organization,
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
  quickFilterValue,
  rowCount: initialRowCount = 0,
  rows: initialRows = [],
}: EquipmentListProps) => {
  const organizationSlug = organization?.slug ?? "";
  const closed = !!organization?.closedAt;

  const {
    filterModel,
    handleFilterModelChange,
    handlePaginationModelChange,
    paginationModel,
    sortModel,
  } = useDataGridQueryState({ page, pageSize, quickFilterValue });

  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const apiRef = useGridApiRef();

  const tEquipment = useTranslations("equipment");
  const tCommon = useTranslations("common");

  const {
    data: { data: rows, total: rowCount } = {
      data: initialRows,
      total: initialRowCount,
    },
    mutate,
    isValidating,
  } = useSWR(
    !loading && [
      `/api/organizations/${organizationSlug}/equipment`,
      filterModel.quickFilterValues,
      paginationModel.page,
      paginationModel.pageSize,
    ],
    async () =>
      fetcher<EquipmentListResponse>(
        `/api/organizations/${organizationSlug}/equipment?${getDataGridSearchParams(paginationModel, filterModel, sortModel)}`,
      ),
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

  const handleCreateEquipment = useCallback(() => {
    setDialog({
      content: (
        <EquipmentDialog
          equipment={null}
          mutate={mutate}
          organizationSlug={organizationSlug}
        />
      ),
      formId: "equipment-form",
      open: true,
      title: tEquipment("actions.create.title"),
    });
  }, [mutate, organizationSlug, setDialog, tEquipment]);

  const handleUpdateEquipment = useCallback(
    (equipment: Equipment) => {
      setDialog({
        content: (
          <EquipmentDialog
            equipment={equipment}
            mutate={mutate}
            organizationSlug={organizationSlug}
          />
        ),
        formId: "equipment-form",
        open: true,
        title: tEquipment("actions.update.title"),
      });
    },
    [mutate, organizationSlug, setDialog, tEquipment],
  );

  const handleEquipmentTasks = useCallback(
    (equipment: Equipment, editingTask?: EquipmentMaintenanceTask) => {
      if (!organization) return;

      setDialog({
        confirmText: tEquipment(
          editingTask ? "task.actions.save" : "task.actions.create.title",
        ),
        content: (
          <EquipmentTasksDialog
            editingTask={editingTask}
            equipment={equipment}
            mutate={mutate}
            organization={organization}
          />
        ),
        formId: "equipment-task-form",
        open: true,
        title: tEquipment("task.title", { name: equipment.name }),
      });
    },
    [mutate, organization, setDialog, tEquipment],
  );

  const handleMaintenanceLogs = useCallback(
    (equipment: Equipment) => {
      setDialog({
        confirmText: tEquipment("log.actions.create.title"),
        content: (
          <MaintenanceLogsDialog
            canDelete={canUpdate && !closed}
            closed={closed}
            equipment={equipment}
            mutate={mutate}
            organizationSlug={organizationSlug}
          />
        ),
        formId: "equipment-maintenance-log-form",
        open: true,
        showConfirm: !closed,
        title: tEquipment("log.title", { name: equipment.name }),
      });
    },
    [canUpdate, closed, mutate, organizationSlug, setDialog, tEquipment],
  );

  const handleDeleteEquipment = useCallback(
    ({ id, name }: Equipment) => {
      setDialog({
        content: (
          <DialogContentText>
            {tEquipment.rich("actions.delete.confirm", {
              bold: (chunks) => <strong>{chunks}</strong>,
              name,
            })}
          </DialogContentText>
        ),
        onConfirm: async () => {
          try {
            await fetcher(
              `/api/organizations/${organizationSlug}/equipment/${id}`,
              { method: "DELETE" },
            );

            enqueueSnackbar(tEquipment("actions.delete.success"), {
              variant: "success",
            });
          } catch (error) {
            enqueueSnackbar(getErrorMessage(error), { variant: "error" });
          }

          mutate();
        },
        open: true,
        title: tEquipment("actions.delete.title"),
      });
    },
    [mutate, organizationSlug, setDialog, tEquipment],
  );

  const columns = useMemo<GridColDef[]>(
    () => [
      ...(canMaintain || canUpdate || canDelete
        ? [
            {
              disableColumnMenu: true,
              disableExport: true,
              field: "actions",
              headerName: tEquipment("actions.label"),
              renderCell: ({ row }: GridRenderCellParams<Equipment>) => (
                <ActionsStack direction="row">
                  {canMaintain && row.tasks.length > 0 && (
                    <Tooltip title={tEquipment("log.label")}>
                      <IconButton
                        onClick={() => handleMaintenanceLogs(row)}
                        size="small"
                      >
                        <TaskAlt fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  )}
                  {canUpdate && (
                    <Tooltip title={tEquipment("task.label")}>
                      <span>
                        <IconButton
                          aria-label={tEquipment("task.label")}
                          disabled={closed}
                          onClick={() => handleEquipmentTasks(row)}
                          size="small"
                        >
                          <Build fontSize="small" />
                        </IconButton>
                      </span>
                    </Tooltip>
                  )}
                  {canUpdate && (
                    <Tooltip title={tEquipment("actions.update.title")}>
                      <span>
                        <IconButton
                          aria-label={tEquipment("actions.update.title")}
                          disabled={closed}
                          onClick={() => handleUpdateEquipment(row)}
                          size="small"
                        >
                          <Edit fontSize="small" />
                        </IconButton>
                      </span>
                    </Tooltip>
                  )}
                  {canDelete && (
                    <Tooltip title={tEquipment("actions.delete.title")}>
                      <span>
                        <IconButton
                          aria-label={tEquipment("actions.delete.title")}
                          color="error"
                          disabled={closed}
                          onClick={() => handleDeleteEquipment(row)}
                          size="small"
                        >
                          <Delete fontSize="small" />
                        </IconButton>
                      </span>
                    </Tooltip>
                  )}
                </ActionsStack>
              ),
              resizable: false,
            },
          ]
        : []),
      { field: "name", headerName: tEquipment("name.label") },
      {
        field: "brand",
        headerName: `${tEquipment("brand.label")} ${tCommon("optional")}`,
        renderCell: renderEmptyableCell,
      },
      {
        field: "model",
        headerName: `${tEquipment("model.label")} ${tCommon("optional")}`,
        renderCell: renderEmptyableCell,
      },
      {
        field: "purchasedOn",
        headerName: `${tEquipment("purchasedOn.label")} ${tCommon("optional")}`,
        renderCell: renderEmptyableCell,
        valueFormatter: (value: string | null) =>
          value ? format.dateTime(toStoreDate(value).toDate(), "date") : "",
      },
      {
        field: "tasks",
        headerName: tEquipment("tasks"),
        renderCell: ({ row, value }: GridRenderCellParams<Equipment>) => {
          const orphanTask = row.tasks.find(hasNoCountedMenuItems);
          const hasOverdueTask = row.tasks.some(({ overdue }) => overdue);

          return (
            <TaskCountStack direction="row">
              {hasOverdueTask && (
                <Tooltip title={tEquipment("task.overdue")}>
                  {canMaintain ? (
                    <IconButton
                      color="error"
                      onClick={() => handleMaintenanceLogs(row)}
                      size="small"
                    >
                      <ErrorOutlined fontSize="small" />
                    </IconButton>
                  ) : (
                    <ErrorOutlined color="error" fontSize="small" />
                  )}
                </Tooltip>
              )}
              {orphanTask && (
                <Tooltip title={tEquipment("task.menuItemsDeleted")}>
                  {canUpdate && !closed ? (
                    <IconButton
                      color="warning"
                      onClick={() => handleEquipmentTasks(row, orphanTask)}
                      size="small"
                    >
                      <Warning fontSize="small" />
                    </IconButton>
                  ) : (
                    <Warning color="warning" fontSize="small" />
                  )}
                </Tooltip>
              )}
              {value}
            </TaskCountStack>
          );
        },
        type: "number",
        valueGetter: (_value, row: Equipment) => row.tasks.length,
      },
      {
        field: "note",
        headerName: `${tEquipment("note.label")} ${tCommon("optional")}`,
        maxWidth: 320,
        renderCell: renderEmptyableCell,
      },
      {
        field: "createdAt",
        headerName: tEquipment("createdAt"),
        valueFormatter: (value: string) =>
          format.dateTime(new Date(value), "short"),
      },
      {
        field: "updatedAt",
        headerName: tEquipment("updatedAt"),
        valueFormatter: (value: string) =>
          format.dateTime(new Date(value), "short"),
      },
    ],
    [
      canDelete,
      canMaintain,
      canUpdate,
      closed,
      format,
      handleDeleteEquipment,
      handleEquipmentTasks,
      handleMaintenanceLogs,
      handleUpdateEquipment,
      tCommon,
      tEquipment,
    ],
  );

  return (
    <>
      {canCreate && (
        <ToolbarStack direction="row">
          <Button
            disabled={closed}
            onClick={handleCreateEquipment}
            size="small"
            startIcon={<Add />}
            variant="contained"
          >
            {tEquipment("actions.create.title")}
          </Button>
        </ToolbarStack>
      )}
      <DataGrid
        {...DATA_GRID_PROPS}
        apiRef={apiRef}
        columns={columns}
        disableColumnFilter
        disableColumnSorting
        filterMode="server"
        filterModel={filterModel}
        loading={loading || isValidating}
        onFilterModelChange={handleFilterModelChange}
        onPaginationModelChange={handlePaginationModelChange}
        pageSizeOptions={getPageSizeOptions(paginationModel.pageSize)}
        paginationMode="server"
        paginationModel={paginationModel}
        rowCount={rowCount}
        rows={rows}
      />
    </>
  );
};

export default EquipmentList;
