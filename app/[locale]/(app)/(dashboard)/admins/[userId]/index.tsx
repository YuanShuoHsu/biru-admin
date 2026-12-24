"use client";

import type { UserWithRole } from "better-auth/client/plugins";
import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useCallback, useMemo, useState } from "react";
import useSWR, { useSWRConfig } from "swr";

import RevokeUserSessionDialogContent from "./RevokeUserSessionDialogContent";

import DataGrid from "@/components/DataGrid";
import { renderEmptyableCell } from "@/components/EmptyCell";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";
import { DEFAULT_PAGE_SIZE, getPageSizeOptions } from "@/constants/pagination";

import { useDataGridQueryState } from "@/hooks/useDataGridQueryState";
import { deviceSessionsKey } from "@/hooks/useDeviceSessions";
import {
  useDateFilterOperators,
  useStringFilterOperators,
} from "@/hooks/useFilterOperators";
import { useRowSelection } from "@/hooks/useRowSelection";
import { useSession } from "@/hooks/useSession";

import { Cancel, DeleteOutlined, LockReset } from "@mui/icons-material";
import {
  Button,
  Chip,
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
  UserSession,
  UserSessionFilterField,
  UserSessionListResponse,
  UserSessionSortField,
} from "@/types/admins";
import type { FilterOperator, SortDirection } from "@/types/dataGrid";

import { formatUserAgent, isActiveSession } from "@/utils/auth";
import { getDataGridSearchParams } from "@/utils/dataGrid";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

const ActionsStack = styled(Stack)(({ theme }) => ({
  height: "100%",
  alignItems: "center",
  gap: theme.spacing(1),
}));

const ExpiresAtStack = styled(Stack)(({ theme }) => ({
  height: "100%",
  alignItems: "center",
  gap: theme.spacing(1),
}));

const StyledIconButton = styled(IconButton, {
  shouldForwardProp: (prop) => prop !== "visible",
})<{ visible: boolean }>(({ visible }) => ({
  visibility: visible ? "visible" : "hidden",
}));

const ToolbarStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(1),
}));

interface UserSessionsProps {
  filterField?: UserSessionFilterField;
  filterOperator?: FilterOperator;
  filterValue?: string;
  loading?: boolean;
  page?: number;
  pageSize?: number;
  quickFilterValue?: string;
  rowCount?: number;
  rows?: UserSession[];
  sortBy?: UserSessionSortField;
  sortDirection?: SortDirection;
  user?: UserWithRole;
}

const UserSessions = ({
  filterField,
  filterOperator,
  filterValue,
  loading = false,
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
  quickFilterValue,
  rowCount: initialRowCount = 0,
  rows: initialRows = [],
  sortBy,
  sortDirection,
  user,
}: UserSessionsProps) => {
  const userEmail = user?.email ?? "";
  const userId = user?.id ?? "";

  const [isSelectMode, setIsSelectMode] = useState(false);
  const {
    filterModel,
    handleFilterModelChange,
    handlePaginationModelChange,
    handleSortModelChange,
    paginationModel,
    sortModel,
  } = useDataGridQueryState({
    filterField,
    filterOperator,
    filterValue,
    page,
    pageSize,
    quickFilterValue,
    sortBy,
    sortDirection,
  });

  const apiRef = useGridApiRef();

  const currentSession = useSession();

  const { setDialog } = useDialogStore((state) => state);

  const { mutate: mutateGlobal } = useSWRConfig();

  const format = useFormatter();

  const tUserSessions = useTranslations("admins.userSessions");

  const dateFilterOperators = useDateFilterOperators();
  const stringFilterOperators = useStringFilterOperators();

  const {
    data: { data: rows, total: rowCount } = {
      data: initialRows,
      total: initialRowCount,
    },
    mutate,
    isValidating,
  } = useSWR(
    !loading && [
      `/api/users/${userId}/sessions`,
      filterModel.items[0]?.field,
      filterModel.items[0]?.operator,
      filterModel.items[0]?.value,
      filterModel.quickFilterValues,
      paginationModel.page,
      paginationModel.pageSize,
      sortModel,
    ],
    ([url]) =>
      fetcher<UserSessionListResponse>(
        `${url}?${getDataGridSearchParams(paginationModel, filterModel, sortModel)}`,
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

  const isUserSessionSelectable = useCallback(
    (session: UserSession) =>
      session.id !== currentSession?.session.id && isActiveSession(session),
    [currentSession?.session.id],
  );

  const {
    clearRowSelection,
    hasSelectableRows,
    rowSelectionProps,
    selectedRows,
  } = useRowSelection({
    enabled: isSelectMode,
    isRowSelectable: isUserSessionSelectable,
    rows,
  });

  const revokeUserSessions = useCallback(
    async (ids: string[]) => {
      try {
        await fetcher(`/api/users/${userId}/sessions`, {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids }),
        });
      } finally {
        mutateGlobal(deviceSessionsKey);
        mutate();
      }
    },
    [mutate, mutateGlobal, userId],
  );

  const handleRevokeUserSession = useCallback(
    (session: UserSession) => {
      setDialog({
        content: <RevokeUserSessionDialogContent session={session} />,
        onConfirm: async () => {
          try {
            await revokeUserSessions([session.id]);

            enqueueSnackbar(
              tUserSessions("actions.revokeUserSession.success", {
                email: userEmail,
              }),
              { variant: "success" },
            );
          } catch (error) {
            enqueueSnackbar(getErrorMessage(error), {
              variant: "error",
            });
          }
        },
        open: true,
        title: tUserSessions("actions.revokeUserSession.title"),
      });
    },
    [revokeUserSessions, setDialog, tUserSessions, userEmail],
  );

  const handleResetTwoFactor = useCallback(() => {
    setDialog({
      content: (
        <DialogContentText>
          {tUserSessions.rich("actions.resetTwoFactor.confirm", {
            bold: (chunks) => <strong>{chunks}</strong>,
            email: userEmail,
          })}
        </DialogContentText>
      ),
      onConfirm: async () => {
        try {
          await fetcher(`/api/users/${userId}/two-factor`, {
            method: "DELETE",
          });

          mutateGlobal(deviceSessionsKey);
          mutate();

          enqueueSnackbar(
            tUserSessions("actions.resetTwoFactor.success", {
              email: userEmail,
            }),
            { variant: "success" },
          );
        } catch (error) {
          enqueueSnackbar(getErrorMessage(error), {
            variant: "error",
          });
        }
      },
      open: true,
      title: tUserSessions("actions.resetTwoFactor.title"),
    });
  }, [mutate, mutateGlobal, setDialog, tUserSessions, userEmail, userId]);

  const handleEnterUserSessionBatchRevokeMode = useCallback(() => {
    setIsSelectMode(true);
    setTimeout(() => apiRef.current?.autosizeColumns(autosizeOptions), 0);
  }, [apiRef]);

  const handleSubmitUserSessionBatchRevoke = useCallback(() => {
    const count = selectedRows.length;

    setDialog({
      content: (
        <DialogContentText>
          {tUserSessions.rich("actions.batchRevokeUserSession.submit.confirm", {
            bold: (chunks) => <strong>{chunks}</strong>,
            count,
          })}
        </DialogContentText>
      ),
      onConfirm: async () => {
        try {
          await revokeUserSessions(selectedRows.map(({ id }) => id));

          setIsSelectMode(false);
          clearRowSelection();

          setTimeout(() => apiRef.current?.autosizeColumns(autosizeOptions), 0);

          enqueueSnackbar(
            tUserSessions("actions.batchRevokeUserSession.submit.success", {
              count,
            }),
            {
              variant: "success",
            },
          );
        } catch (error) {
          enqueueSnackbar(getErrorMessage(error), {
            variant: "error",
          });
        }
      },
      open: true,
      title: tUserSessions("actions.batchRevokeUserSession.submit.label", {
        count,
      }),
    });
  }, [
    apiRef,
    clearRowSelection,
    revokeUserSessions,
    selectedRows,
    setDialog,
    tUserSessions,
  ]);

  const handleCancelUserSessionBatchRevoke = useCallback(() => {
    setIsSelectMode(false);
    clearRowSelection();

    setTimeout(() => apiRef.current?.autosizeColumns(autosizeOptions), 0);
  }, [apiRef, clearRowSelection]);

  const columns = useMemo<GridColDef[]>(
    () => [
      ...(!isSelectMode
        ? [
            {
              disableColumnMenu: true,
              disableExport: true,
              field: "actions",
              filterable: false,
              headerName: tUserSessions("actions.label"),
              renderCell: ({ row }: GridRenderCellParams<UserSession>) => {
                const isCurrent = row.id === currentSession?.session.id;

                return (
                  <ActionsStack direction="row">
                    {hasSelectableRows && (
                      <Tooltip
                        title={tUserSessions("actions.revokeUserSession.title")}
                      >
                        <StyledIconButton
                          color="error"
                          onClick={(event) => {
                            event.stopPropagation();

                            handleRevokeUserSession(row);
                          }}
                          size="small"
                          visible={isUserSessionSelectable(row)}
                        >
                          <DeleteOutlined fontSize="small" />
                        </StyledIconButton>
                      </Tooltip>
                    )}
                    {isCurrent && (
                      <Chip
                        label={tUserSessions("current")}
                        size="small"
                        variant="outlined"
                      />
                    )}
                  </ActionsStack>
                );
              },
              resizable: false,
              sortable: false,
            },
          ]
        : []),
      {
        field: "userAgent",
        filterOperators: stringFilterOperators,
        headerName: tUserSessions("userAgent.label"),
        renderCell: renderEmptyableCell,
        valueGetter: (_value: unknown, { userAgent }: UserSession) =>
          formatUserAgent(userAgent),
      },
      {
        field: "ipAddress",
        filterOperators: stringFilterOperators,
        headerName: tUserSessions("ipAddress.label"),
        renderCell: renderEmptyableCell,
      },
      {
        field: "impersonatorName",
        filterable: false,
        headerName: tUserSessions("impersonatorName"),
        renderCell: renderEmptyableCell,
        sortable: false,
      },
      {
        field: "impersonatorEmail",
        filterable: false,
        headerName: tUserSessions("impersonatorEmail"),
        renderCell: renderEmptyableCell,
        sortable: false,
      },
      {
        field: "createdAt",
        filterOperators: dateFilterOperators,
        headerName: tUserSessions("createdAt"),
        valueFormatter: (value: string) =>
          format.dateTime(new Date(value), "short"),
      },
      {
        field: "expiresAt",
        filterOperators: dateFilterOperators,
        headerName: tUserSessions("expiresAt"),
        renderCell: ({
          formattedValue,
          row,
        }: GridRenderCellParams<UserSession>) => (
          <ExpiresAtStack direction="row">
            {formattedValue}
            {!isActiveSession(row) && (
              <Chip
                label={tUserSessions("expired")}
                size="small"
                variant="outlined"
              />
            )}
          </ExpiresAtStack>
        ),
        valueFormatter: (value: string) =>
          format.dateTime(new Date(value), "short"),
      },
    ],
    [
      currentSession?.session,
      dateFilterOperators,
      format,
      handleRevokeUserSession,
      hasSelectableRows,
      isSelectMode,
      isUserSessionSelectable,
      stringFilterOperators,
      tUserSessions,
    ],
  );

  return (
    <>
      <ToolbarStack direction="row">
        {!isSelectMode && (
          <>
            <Button
              disabled={!hasSelectableRows}
              onClick={handleEnterUserSessionBatchRevokeMode}
              size="small"
              startIcon={<DeleteOutlined />}
              variant="outlined"
            >
              {tUserSessions("actions.batchRevokeUserSession.title")}
            </Button>
            {userId !== currentSession?.user.id && (
              <Button
                onClick={handleResetTwoFactor}
                size="small"
                startIcon={<LockReset />}
                variant="outlined"
              >
                {tUserSessions("actions.resetTwoFactor.title")}
              </Button>
            )}
          </>
        )}
        {isSelectMode && (
          <>
            <Button
              onClick={handleCancelUserSessionBatchRevoke}
              size="small"
              startIcon={<Cancel />}
              variant="outlined"
            >
              {tUserSessions("actions.batchRevokeUserSession.cancel.label")}
            </Button>
            <Button
              color="error"
              disabled={!selectedRows.length}
              onClick={handleSubmitUserSessionBatchRevoke}
              size="small"
              startIcon={<DeleteOutlined />}
              variant="contained"
            >
              {tUserSessions("actions.batchRevokeUserSession.submit.label", {
                count: selectedRows.length,
              })}
            </Button>
          </>
        )}
      </ToolbarStack>
      <DataGrid
        {...DATA_GRID_PROPS}
        {...rowSelectionProps}
        apiRef={apiRef}
        columns={columns}
        filterMode="server"
        filterModel={filterModel}
        loading={loading || isValidating}
        onFilterModelChange={handleFilterModelChange}
        onPaginationModelChange={handlePaginationModelChange}
        onSortModelChange={handleSortModelChange}
        pageSizeOptions={getPageSizeOptions(paginationModel.pageSize)}
        paginationMode="server"
        paginationModel={paginationModel}
        rowCount={rowCount}
        rows={rows}
        sortingMode="server"
        sortModel={sortModel}
      />
    </>
  );
};

export default UserSessions;
