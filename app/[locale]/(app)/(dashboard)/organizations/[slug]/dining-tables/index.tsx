"use client";

import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useCallback, useMemo, useState } from "react";
import useSWR from "swr";

import DiningTableCombinationDialog, {
  DINING_TABLE_COMBINATION_FORM_ID,
} from "./DiningTableCombinationDialog";
import DiningTableDialog, { DINING_TABLE_FORM_ID } from "./DiningTableDialog";

import DataGrid from "@/components/DataGrid";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";
import { DINE_IN_MAX_TABLE_COUNT } from "@/constants/dineIn";

import { useRowSelection } from "@/hooks/useRowSelection";
import { useTablesLabel } from "@/hooks/useTablesLabel";

import { Add, Cancel, Delete, Edit } from "@mui/icons-material";
import {
  Alert,
  Button,
  DialogContentText,
  IconButton,
  List,
  ListItem,
  ListItemText,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";
import { useGridApiRef } from "@mui/x-data-grid";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  DiningTable,
  DiningTableCombination,
  DiningTableHasReservationsResponse,
  DiningTablesResponse,
} from "@/types/organizations";

import { type FetchError, fetcher } from "@/utils/fetcher";

const ActionsStack = styled(Stack)({
  height: "100%",
  alignItems: "center",
});

const ToolbarStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(1),
}));

const deleteByIds = (url: string, ids: string[]) =>
  fetcher(url, {
    body: JSON.stringify({ ids }),
    headers: { "Content-Type": "application/json" },
    method: "DELETE",
  });

interface OrganizationsSlugDiningTablesProps {
  closed: boolean;
  diningTables: DiningTablesResponse;
  organizationSlug: string;
}

const OrganizationsSlugDiningTables = ({
  closed,
  diningTables,
  organizationSlug,
}: OrganizationsSlugDiningTablesProps) => {
  const [selectMode, setSelectMode] = useState<"delete" | "update" | null>(
    null,
  );

  const apiRef = useGridApiRef();
  const combinationsApiRef = useGridApiRef();

  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const tablesLabel = useTablesLabel();

  const tCommon = useTranslations("common");
  const tDiningTables = useTranslations("organizations.diningTables");
  const tReservations = useTranslations("reservations");

  const diningTablesUrl = `/api/organizations/${organizationSlug}/dining-tables`;
  const combinationsUrl = `${diningTablesUrl}/combinations`;

  const autosize = useCallback(
    () =>
      setTimeout(() => {
        apiRef.current?.autosizeColumns(autosizeOptions);
        combinationsApiRef.current?.autosizeColumns(autosizeOptions);
      }, 0),
    [apiRef, combinationsApiRef],
  );

  const {
    data: { combinations, tables } = diningTables,
    isValidating,
    mutate,
  } = useSWR<DiningTablesResponse>(diningTablesUrl, {
    fallbackData: diningTables,
    onSuccess: autosize,
  });

  const {
    clearRowSelection,
    hasSelectableRows,
    rowSelectionProps,
    selectedRows,
  } = useRowSelection({ enabled: !!selectMode, rows: tables });

  const handleSelectMode = useCallback(
    (mode: typeof selectMode) => {
      setSelectMode(mode);
      clearRowSelection();
      autosize();
    },
    [autosize, clearRowSelection],
  );

  const handleSaved = useCallback(() => {
    handleSelectMode(null);

    mutate();
  }, [handleSelectMode, mutate]);

  const handleSave = useCallback(
    (editedTables?: DiningTable[]) =>
      setDialog({
        content: (
          <DiningTableDialog
            diningTablesUrl={diningTablesUrl}
            nextTableNumber={
              Math.max(0, ...tables.map(({ tableNumber }) => tableNumber)) + 1
            }
            onSaved={handleSaved}
            tables={editedTables}
          />
        ),
        formId: DINING_TABLE_FORM_ID,
        open: true,
        title: tDiningTables(
          editedTables ? "actions.update.title" : "actions.create.title",
        ),
      }),
    [diningTablesUrl, handleSaved, setDialog, tables, tDiningTables],
  );

  const showBlockingReservations = useCallback(
    (
      reservations: NonNullable<
        DiningTableHasReservationsResponse["reservations"]
      >,
    ) =>
      setDialog({
        onExited: () =>
          setDialog({
            content: (
              <>
                <DialogContentText>
                  {tDiningTables("blocked.hint")}
                </DialogContentText>
                <List dense disablePadding>
                  {reservations.map(
                    ({ id, name, partySize, startAt, tableNumbers }) => (
                      <ListItem disableGutters key={id}>
                        <ListItemText
                          primary={[
                            format.dateTime(new Date(startAt), "compact"),
                            name ?? tReservations("anonymous"),
                          ].join(tCommon("delimiter"))}
                          secondary={[
                            tReservations("partySize", { count: partySize }),
                            tablesLabel(tableNumbers),
                          ].join(tCommon("delimiter"))}
                        />
                      </ListItem>
                    ),
                  )}
                </List>
              </>
            ),
            open: true,
            showConfirm: false,
            title: tDiningTables("blocked.title"),
          }),
      }),
    [format, setDialog, tablesLabel, tCommon, tDiningTables, tReservations],
  );

  const handleDelete = useCallback(
    (deletedTables: DiningTable[]) => {
      const label = tablesLabel(
        deletedTables.map(({ tableNumber }) => tableNumber),
      );

      setDialog({
        content: (
          <DialogContentText>
            {tDiningTables.rich("actions.delete.confirm", {
              bold: (chunks) => <strong>{chunks}</strong>,
              tables: label,
            })}
          </DialogContentText>
        ),
        onConfirm: async () => {
          try {
            await deleteByIds(
              diningTablesUrl,
              deletedTables.map(({ id }) => id),
            );

            enqueueSnackbar(
              tDiningTables("actions.delete.success", { tables: label }),
              { variant: "success" },
            );

            handleSelectMode(null);
          } catch (error) {
            const { reservations } =
              ((error as FetchError).info as
                | DiningTableHasReservationsResponse
                | undefined) ?? {};
            if (!reservations?.length) throw error;

            showBlockingReservations(reservations);
          } finally {
            await mutate();
          }
        },
        open: true,
        title: tDiningTables("actions.delete.title"),
      });
    },
    [
      diningTablesUrl,
      handleSelectMode,
      mutate,
      setDialog,
      showBlockingReservations,
      tablesLabel,
      tDiningTables,
    ],
  );

  const handleCreateCombination = () =>
    setDialog({
      content: (
        <DiningTableCombinationDialog
          combinationsUrl={combinationsUrl}
          onSaved={mutate}
          tableNumbers={tables.map(({ tableNumber }) => tableNumber)}
        />
      ),
      formId: DINING_TABLE_COMBINATION_FORM_ID,
      open: true,
      title: tDiningTables("combinations.actions.create.title"),
    });

  const handleDeleteCombination = useCallback(
    ({ id, tableNumbers }: DiningTableCombination) => {
      const label = tablesLabel(tableNumbers);

      setDialog({
        content: (
          <DialogContentText>
            {tDiningTables.rich("combinations.actions.delete.confirm", {
              bold: (chunks) => <strong>{chunks}</strong>,
              tables: label,
            })}
          </DialogContentText>
        ),
        onConfirm: async () => {
          try {
            await deleteByIds(combinationsUrl, [id]);

            enqueueSnackbar(
              tDiningTables("combinations.actions.delete.success", {
                tables: label,
              }),
              { variant: "success" },
            );
          } finally {
            await mutate();
          }
        },
        open: true,
        title: tDiningTables("combinations.actions.delete.title"),
      });
    },
    [combinationsUrl, mutate, setDialog, tablesLabel, tDiningTables],
  );

  const columns = useMemo<GridColDef[]>(
    () => [
      ...(!selectMode
        ? [
            {
              disableColumnMenu: true,
              disableExport: true,
              field: "actions",
              filterable: false,
              headerName: tDiningTables("actions.label"),
              renderCell: ({ row }: GridRenderCellParams<DiningTable>) => (
                <ActionsStack direction="row">
                  <Tooltip title={tDiningTables("actions.update.title")}>
                    <IconButton
                      disabled={closed}
                      onClick={() => handleSave([row])}
                      size="small"
                    >
                      <Edit fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title={tDiningTables("actions.delete.title")}>
                    <IconButton
                      color="error"
                      disabled={closed}
                      onClick={() => handleDelete([row])}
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
          ]
        : []),
      {
        field: "tableNumber",
        headerName: tDiningTables("tableNumber"),
        type: "number",
      },
      {
        field: "minPartySize",
        headerName: tDiningTables("minPartySize.label"),
        type: "number",
      },
      {
        field: "maxPartySize",
        headerName: tDiningTables("maxPartySize.label"),
        type: "number",
      },
    ],
    [closed, handleDelete, handleSave, selectMode, tDiningTables],
  );

  const combinationColumns = useMemo<GridColDef[]>(
    () => [
      {
        disableColumnMenu: true,
        disableExport: true,
        field: "actions",
        filterable: false,
        headerName: tDiningTables("actions.label"),
        renderCell: ({ row }: GridRenderCellParams<DiningTableCombination>) => (
          <ActionsStack direction="row">
            <Tooltip title={tDiningTables("combinations.actions.delete.title")}>
              <IconButton
                color="error"
                disabled={closed}
                onClick={() => handleDeleteCombination(row)}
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
        field: "tableNumbers",
        headerName: tDiningTables("combinations.tables"),
        valueGetter: (value: DiningTableCombination["tableNumbers"]) =>
          tablesLabel(value),
      },
      {
        field: "maxPartySize",
        headerName: tDiningTables("maxPartySize.label"),
        type: "number",
      },
    ],
    [closed, handleDeleteCombination, tablesLabel, tDiningTables],
  );

  return (
    <>
      <Alert severity="info">
        {tDiningTables("hint", {
          seats: tables.reduce(
            (total, { maxPartySize }) => total + maxPartySize,
            0,
          ),
        })}
      </Alert>
      <ToolbarStack direction="row">
        {selectMode ? (
          <>
            <Button
              onClick={() => handleSelectMode(null)}
              size="small"
              startIcon={<Cancel />}
              variant="outlined"
            >
              {tDiningTables(
                selectMode === "delete"
                  ? "actions.batchDelete.cancel"
                  : "actions.batchUpdate.cancel",
              )}
            </Button>
            {selectMode === "delete" ? (
              <Button
                color="error"
                disabled={!selectedRows.length}
                onClick={() => handleDelete(selectedRows)}
                size="small"
                startIcon={<Delete />}
                variant="contained"
              >
                {tDiningTables("actions.batchDelete.submit", {
                  count: selectedRows.length,
                })}
              </Button>
            ) : (
              <Button
                disabled={!selectedRows.length}
                onClick={() => handleSave(selectedRows)}
                size="small"
                startIcon={<Edit />}
                variant="contained"
              >
                {tDiningTables("actions.batchUpdate.submit", {
                  count: selectedRows.length,
                })}
              </Button>
            )}
          </>
        ) : (
          <>
            <Button
              disabled={closed || tables.length >= DINE_IN_MAX_TABLE_COUNT}
              onClick={() => handleSave()}
              size="small"
              startIcon={<Add />}
              variant="contained"
            >
              {tDiningTables("actions.create.title")}
            </Button>
            <Button
              disabled={closed || !hasSelectableRows}
              onClick={() => handleSelectMode("update")}
              size="small"
              startIcon={<Edit />}
              variant="outlined"
            >
              {tDiningTables("actions.batchUpdate.title")}
            </Button>
            <Button
              disabled={closed || !hasSelectableRows}
              onClick={() => handleSelectMode("delete")}
              size="small"
              startIcon={<Delete />}
              variant="outlined"
            >
              {tDiningTables("actions.batchDelete.title")}
            </Button>
          </>
        )}
      </ToolbarStack>
      <DataGrid
        {...DATA_GRID_PROPS}
        {...rowSelectionProps}
        apiRef={apiRef}
        columns={columns}
        loading={isValidating}
        rows={tables}
      />
      <Typography component="h2" variant="h6">
        {tDiningTables("combinations.label")}
      </Typography>
      <Typography color="textSecondary" variant="body2">
        {tDiningTables("combinations.hint")}
      </Typography>
      <ToolbarStack direction="row">
        <Button
          disabled={closed || tables.length < 2}
          onClick={handleCreateCombination}
          size="small"
          startIcon={<Add />}
          variant="contained"
        >
          {tDiningTables("combinations.actions.create.title")}
        </Button>
      </ToolbarStack>
      <DataGrid
        {...DATA_GRID_PROPS}
        apiRef={combinationsApiRef}
        columns={combinationColumns}
        loading={isValidating}
        rows={combinations}
      />
    </>
  );
};

export default OrganizationsSlugDiningTables;
