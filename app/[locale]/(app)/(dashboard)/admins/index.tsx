// https://better-auth.com/docs/plugins/admin

// https://mui.com/x/react-data-grid/column-dimensions/#ColumnAutosizingAsync.tsx
// https://mui.com/x/react-data-grid/filtering/
// https://mui.com/x/react-data-grid/filtering/customization/
// https://mui.com/x/react-data-grid/filtering/quick-filter/
// https://mui.com/x/react-data-grid/filtering/server-side/
// https://mui.com/x/react-data-grid/pagination/
// https://mui.com/x/react-data-grid/performance/
// https://mui.com/x/react-data-grid/server-side-data/

"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { enqueueSnackbar } from "notistack";
import { useCallback, useMemo, useState } from "react";
import useSWR, { useSWRConfig } from "swr";

import BanUserDialogContent from "./BanUserDialogContent";
import CreateUserDialogContent from "./CreateUserDialogContent";
import SetRoleDialogContent from "./SetRoleDialogContent";
import SetUserPasswordDialogContent from "./SetUserPasswordDialogContent";
import UpdateUserDialogContent from "./UpdateUserDialogContent";

import DataGrid from "@/components/DataGrid";
import EmptyCell, { renderEmptyableCell } from "@/components/EmptyCell";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";
import {
  DEFAULT_PAGE_SIZE,
  DEFAULT_PAGINATION_QUERY,
  getPageSizeOptions,
} from "@/constants/pagination";
import {
  DEFAULT_AUTHENTICATED_ROUTE,
  IMPERSONATE_RETURN_KEY,
} from "@/constants/route";

import { useStorefrontNavItem } from "@/hooks/useAuth";
import { useDataGridQueryState } from "@/hooks/useDataGridQueryState";
import { deviceSessionsKey } from "@/hooks/useDeviceSessions";
import {
  useDateFilterOperators,
  useEnumFilterOperators,
  useStringFilterOperators,
} from "@/hooks/useFilterOperators";
import { useRowSelection } from "@/hooks/useRowSelection";
import { useSession } from "@/hooks/useSession";

import { usePathname, useRouter } from "@/i18n/navigation";

import { authClient } from "@/lib/auth-client";

import {
  AssignmentInd,
  Block,
  Cancel,
  CheckCircle,
  Delete,
  Devices,
  ErrorOutlined,
  LockOpen,
  MailOutlined,
  ManageAccounts,
  Password,
  PersonAdd,
  SupervisorAccount,
  UnsubscribeOutlined,
} from "@mui/icons-material";
import {
  Avatar,
  Button,
  Chip,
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

import { useAuthStore } from "@/providers/auth-store-provider";
import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  User,
  UserFilterField,
  UserFilterOperator,
  UserListResponse,
  UserRole,
  UserSortField,
} from "@/types/admins";
import type { SortDirection } from "@/types/dataGrid";

import { getDataGridSearchParams } from "@/utils/dataGrid";
import { getAdminEnumOptions } from "@/utils/enumOptions";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";
import { getHref } from "@/utils/href";

const ConfirmStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
}));

const ActionsStack = styled(Stack)(({ theme }) => ({
  height: "100%",
  alignItems: "center",
  gap: theme.spacing(1),
}));

const StyledIconButton = styled(IconButton, {
  shouldForwardProp: (prop) => prop !== "visible",
})<{ visible: boolean }>(({ visible }) => ({
  visibility: visible ? "visible" : "hidden",
}));

const AvatarStack = styled(Stack)({
  height: "100%",
  alignItems: "center",
});

const StyledAvatar = styled(Avatar)(({ theme }) => ({
  width: 24,
  height: 24,
  backgroundColor: theme.vars.palette.background.paper,
  border: `1px solid ${theme.vars.palette.primary.main}`,
  color: theme.vars.palette.primary.main,
  fontSize: 12,

  [theme.getColorSchemeSelector("dark")]: {
    backgroundColor: theme.vars.palette.common.white,
    border: `1px solid ${theme.vars.palette.primary.main}`,
    color: theme.vars.palette.primary.contrastText,
  },
}));

const StatusStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(0.5),
}));

const ToolbarStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(2),
}));

// 封鎖原因留空時，better-auth 存成這串英文
const DEFAULT_BAN_REASON = "No reason";

const isBanned = ({ banExpires, banned }: User) =>
  !!banned && (!banExpires || new Date(banExpires) > new Date());

const ROLE_COLOR_MAP: Record<UserRole, "error" | "default"> = {
  admin: "error",
  user: "default",
};

interface AdminsProps {
  filterField?: UserFilterField;
  filterOperator?: UserFilterOperator;
  filterValue?: string;
  loading?: boolean;
  page?: number;
  pageSize?: number;
  quickFilterValue?: string;
  rowCount?: number;
  rows?: User[];
  sortBy?: UserSortField;
  sortDirection?: SortDirection;
}

const Admins = ({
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
}: AdminsProps) => {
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

  const session = useSession();
  const { setSession } = useAuthStore((state) => state);
  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const apiRef = useGridApiRef();

  const pathname = usePathname();
  const searchParams = useSearchParams();

  const router = useRouter();

  const storefrontSettingsHref = useStorefrontNavItem()("/auth/settings").to;

  const { mutate } = useSWRConfig();

  const tAdmins = useTranslations("admins");
  const tCommon = useTranslations("common");

  const textFilterOperators = useStringFilterOperators();
  const enumFilterOperators = useEnumFilterOperators();
  const dateFilterOperators = useDateFilterOperators();

  const enumOptions = useMemo(() => getAdminEnumOptions(tAdmins), [tAdmins]);

  const {
    data: { data: rows, total: rowCount } = {
      data: initialRows,
      total: initialRowCount,
    },
    mutate: mutateAdmins,
    isValidating,
  } = useSWR(
    !loading && [
      "/api/admins",
      filterModel.items[0]?.field,
      filterModel.items[0]?.operator,
      filterModel.items[0]?.value,
      filterModel.quickFilterValues,
      paginationModel.page,
      paginationModel.pageSize,
      sortModel,
    ],
    async () => {
      const params = getDataGridSearchParams(
        paginationModel,
        filterModel,
        sortModel,
        enumOptions,
      );

      return fetcher<UserListResponse>(`/api/users/list?${params}`);
    },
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

  const currentUserId = session?.user?.id;

  const isUserSelectable = useCallback(
    ({ deletable, id }: User) => id !== currentUserId && deletable,
    [currentUserId],
  );

  const {
    clearRowSelection,
    hasSelectableRows,
    rowSelectionProps,
    selectedRows,
  } = useRowSelection({
    enabled: isSelectMode,
    isRowSelectable: isUserSelectable,
    rows,
  });
  const hasOtherUser = rows.some(({ id }) => id !== currentUserId);
  const hasSessionUser = rows.some(({ hasSession }) => hasSession);
  const hasImpersonableUser = rows.some(
    (row) => row.id !== currentUserId && row.role !== "admin" && !isBanned(row),
  );

  const handleCreateUser = () => {
    setDialog({
      content: <CreateUserDialogContent mutateAdmins={mutateAdmins} />,
      formId: "create-user-form",
      open: true,
      title: tAdmins("actions.createUser.title"),
    });
  };

  const handleUpdateUser = useCallback(
    (user: User) => {
      setDialog({
        content: (
          <UpdateUserDialogContent mutateAdmins={mutateAdmins} user={user} />
        ),
        formId: "update-user-form",
        open: true,
        title: tAdmins("actions.updateUser.title"),
      });
    },
    [mutateAdmins, setDialog, tAdmins],
  );

  const handleSetRole = useCallback(
    (user: User) => {
      setDialog({
        content: (
          <SetRoleDialogContent mutateAdmins={mutateAdmins} user={user} />
        ),
        formId: "set-role-form",
        open: true,
        title: tAdmins("actions.setRole.title"),
      });
    },
    [mutateAdmins, setDialog, tAdmins],
  );

  const handleSetUserPassword = useCallback(
    (user: User) => {
      setDialog({
        content: (
          <SetUserPasswordDialogContent
            mutateAdmins={mutateAdmins}
            user={user}
          />
        ),
        formId: "set-user-password-form",
        open: true,
        title: tAdmins("actions.setUserPassword.title"),
      });
    },
    [mutateAdmins, setDialog, tAdmins],
  );

  const handleBanUser = useCallback(
    (user: User) => {
      setDialog({
        content: (
          <BanUserDialogContent mutateAdmins={mutateAdmins} user={user} />
        ),
        formId: "ban-user-form",
        open: true,
        title: tAdmins("actions.banUser.title"),
      });
    },
    [mutateAdmins, setDialog, tAdmins],
  );

  const handleUnbanUser = useCallback(
    ({ id, email }: User) => {
      setDialog({
        content: (
          <DialogContentText>
            {tAdmins.rich("actions.unbanUser.confirm", {
              bold: (chunks) => <strong>{chunks}</strong>,
              email,
            })}
          </DialogContentText>
        ),
        onConfirm: async () => {
          await authClient.admin.unbanUser(
            { userId: id },
            {
              onError: ({ error: { message } }) => {
                enqueueSnackbar(message, { variant: "error" });
              },
              onSuccess: () => {
                const message = tAdmins("actions.unbanUser.success", { email });
                enqueueSnackbar(message, { variant: "success" });

                mutateAdmins();
              },
            },
          );
        },
        open: true,
        title: tAdmins("actions.unbanUser.title"),
      });
    },
    [mutateAdmins, setDialog, tAdmins],
  );

  const handleImpersonateUser = useCallback(
    (user: User) => {
      setDialog({
        content: (
          <DialogContentText>
            {tAdmins.rich("actions.impersonateUser.confirm", {
              bold: (chunks) => <strong>{chunks}</strong>,
              email: user.email,
            })}
          </DialogContentText>
        ),
        onConfirm: async () => {
          await authClient.admin.impersonateUser(
            { userId: user.id },
            {
              onError: ({ error: { message } }) => {
                enqueueSnackbar(message, {
                  variant: "error",
                });
              },
              onSuccess: async () => {
                const { data, error } = await authClient.getSession();
                if (!error) setSession(data);
                await mutate(() => true);

                enqueueSnackbar(
                  tAdmins("actions.impersonateUser.success", {
                    email: user.email,
                  }),
                  { variant: "success" },
                );

                try {
                  sessionStorage.setItem(
                    IMPERSONATE_RETURN_KEY,
                    `${pathname}?${searchParams.toString()}`,
                  );
                } catch {}

                const canAccessAdmin =
                  !!error ||
                  data?.user.role === "admin" ||
                  (await authClient.organization.list()).data?.length !== 0;

                router.replace(
                  canAccessAdmin
                    ? DEFAULT_AUTHENTICATED_ROUTE
                    : storefrontSettingsHref!,
                );
                if (error) router.refresh();
              },
            },
          );
        },
        open: true,
        title: tAdmins("actions.impersonateUser.title"),
      });
    },
    [
      mutate,
      pathname,
      router,
      searchParams,
      setDialog,
      setSession,
      storefrontSettingsHref,
      tAdmins,
    ],
  );

  const handleRemoveUser = useCallback(
    ({ id, email }: User) => {
      setDialog({
        content: (
          <DialogContentText>
            {tAdmins.rich("actions.removeUser.confirm", {
              bold: (chunks) => <strong>{chunks}</strong>,
              email,
            })}
          </DialogContentText>
        ),
        onConfirm: async () => {
          await authClient.admin.removeUser(
            { userId: id },
            {
              onError: ({ error: { message } }) => {
                enqueueSnackbar(message, { variant: "error" });
              },
              onSuccess: () => {
                const message = tAdmins("actions.removeUser.success", {
                  email,
                });
                enqueueSnackbar(message, { variant: "success" });
              },
            },
          );

          mutateAdmins();
          mutate(deviceSessionsKey);
        },
        open: true,
        title: tAdmins("actions.removeUser.title"),
      });
    },
    [mutate, mutateAdmins, setDialog, tAdmins],
  );

  const handleEnterUserBatchRemoveMode = useCallback(() => {
    setIsSelectMode(true);
    setTimeout(() => apiRef.current?.autosizeColumns(autosizeOptions), 0);
  }, [apiRef]);

  const handleSubmitUserBatchRemove = useCallback(() => {
    const count = selectedRows.length;

    setDialog({
      content: (
        <ConfirmStack>
          <DialogContentText>
            {tAdmins.rich("actions.batchRemoveUser.submit.confirm", {
              bold: (chunks) => <strong>{chunks}</strong>,
              count,
            })}
          </DialogContentText>
          <List dense disablePadding>
            {selectedRows.map(({ email, id }) => (
              <ListItem disableGutters key={id}>
                <ListItemText primary={email} />
              </ListItem>
            ))}
          </List>
        </ConfirmStack>
      ),
      onConfirm: async () => {
        try {
          await fetcher(`/api/users`, {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ids: selectedRows.map(({ id }) => id) }),
          });

          setIsSelectMode(false);
          clearRowSelection();

          setTimeout(() => apiRef.current?.autosizeColumns(autosizeOptions), 0);

          enqueueSnackbar(
            tAdmins("actions.batchRemoveUser.submit.success", { count }),
            {
              variant: "success",
            },
          );
        } catch (error) {
          enqueueSnackbar(getErrorMessage(error), {
            variant: "error",
          });
        }

        mutateAdmins();
        mutate(deviceSessionsKey);
      },
      open: true,
      title: tAdmins("actions.batchRemoveUser.submit.label", { count }),
    });
  }, [
    apiRef,
    clearRowSelection,
    mutate,
    mutateAdmins,
    selectedRows,
    setDialog,
    tAdmins,
  ]);

  const handleCancelUserBatchRemove = useCallback(() => {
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
              headerName: tAdmins("actions.label"),
              renderCell: ({ row }: GridRenderCellParams<User>) => {
                const banned = isBanned(row);
                const isCurrentUser = row.id === currentUserId;

                return (
                  <ActionsStack direction="row">
                    <Tooltip title={tAdmins("actions.updateUser.title")}>
                      <IconButton
                        onClick={(event) => {
                          event.stopPropagation();

                          handleUpdateUser(row);
                        }}
                        size="small"
                      >
                        <ManageAccounts fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    {hasOtherUser && (
                      <Tooltip title={tAdmins("actions.setRole.title")}>
                        <StyledIconButton
                          onClick={(event) => {
                            event.stopPropagation();

                            handleSetRole(row);
                          }}
                          size="small"
                          visible={!isCurrentUser}
                        >
                          <AssignmentInd fontSize="small" />
                        </StyledIconButton>
                      </Tooltip>
                    )}
                    <Tooltip title={tAdmins("actions.setUserPassword.title")}>
                      <IconButton
                        onClick={(event) => {
                          event.stopPropagation();

                          handleSetUserPassword(row);
                        }}
                        size="small"
                      >
                        <Password fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    {hasOtherUser && (
                      <Tooltip
                        title={
                          banned
                            ? tAdmins("actions.unbanUser.title")
                            : tAdmins("actions.banUser.title")
                        }
                      >
                        <StyledIconButton
                          color={banned ? "success" : "warning"}
                          onClick={(event) => {
                            event.stopPropagation();

                            if (banned) {
                              handleUnbanUser(row);
                            } else {
                              handleBanUser(row);
                            }
                          }}
                          size="small"
                          visible={!isCurrentUser}
                        >
                          {banned ? (
                            <LockOpen fontSize="small" />
                          ) : (
                            <Block fontSize="small" />
                          )}
                        </StyledIconButton>
                      </Tooltip>
                    )}
                    {hasSessionUser && (
                      <Tooltip title={tAdmins("userSessions.label")}>
                        <StyledIconButton
                          onClick={(event) => {
                            event.stopPropagation();

                            router.push(
                              getHref(
                                `/admins/${row.id}`,
                                DEFAULT_PAGINATION_QUERY,
                              ),
                            );
                          }}
                          size="small"
                          visible={row.hasSession}
                        >
                          <Devices fontSize="small" />
                        </StyledIconButton>
                      </Tooltip>
                    )}
                    {hasImpersonableUser && (
                      <Tooltip title={tAdmins("actions.impersonateUser.title")}>
                        <StyledIconButton
                          color="info"
                          onClick={(event) => {
                            event.stopPropagation();

                            handleImpersonateUser(row);
                          }}
                          size="small"
                          visible={
                            !isCurrentUser && row.role !== "admin" && !banned
                          }
                        >
                          <SupervisorAccount fontSize="small" />
                        </StyledIconButton>
                      </Tooltip>
                    )}
                    {hasSelectableRows && (
                      <Tooltip title={tAdmins("actions.removeUser.title")}>
                        <StyledIconButton
                          color="error"
                          onClick={(event) => {
                            event.stopPropagation();

                            handleRemoveUser(row);
                          }}
                          size="small"
                          visible={isUserSelectable(row)}
                        >
                          <Delete fontSize="small" />
                        </StyledIconButton>
                      </Tooltip>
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
        field: "imageUrl",
        filterable: false,
        headerName: tAdmins("image"),
        renderCell: ({
          row: { imageUrl, name },
        }: GridRenderCellParams<User>) => (
          <AvatarStack direction="row">
            <StyledAvatar alt={name} src={imageUrl || undefined}>
              {name[0]}
            </StyledAvatar>
          </AvatarStack>
        ),
        sortable: false,
      },
      {
        field: "name",
        filterOperators: textFilterOperators,
        headerName: tAdmins("name"),
      },
      {
        field: "bio",
        filterable: false,
        headerName: `${tAdmins("bio")} ${tCommon("optional")}`,
        renderCell: renderEmptyableCell,
        sortable: false,
      },
      {
        field: "email",
        filterOperators: textFilterOperators,
        headerName: tAdmins("email.label"),
      },
      {
        field: "emailVerified",
        filterOperators: enumFilterOperators,
        headerName: tAdmins("emailVerified.label"),
        renderCell: ({ row }: GridRenderCellParams<User>) => (
          <Chip
            color={row.emailVerified ? "success" : "warning"}
            icon={
              row.emailVerified ? (
                <CheckCircle fontSize="small" />
              ) : (
                <ErrorOutlined fontSize="small" />
              )
            }
            label={
              row.emailVerified
                ? tAdmins("emailVerified.verified")
                : tAdmins("emailVerified.unverified")
            }
            size="small"
            variant="outlined"
          />
        ),
        type: "singleSelect",
        valueGetter: (value: User["emailVerified"]) => String(!!value),
        valueOptions: enumOptions.emailVerified,
      },
      {
        field: "phoneNumber",
        filterOperators: textFilterOperators,
        headerName: tAdmins("phoneNumber.label"),
        renderCell: renderEmptyableCell,
      },
      {
        field: "role",
        filterOperators: enumFilterOperators,
        headerName: tAdmins("role.label"),
        renderCell: ({ row: { role } }: GridRenderCellParams<User>) =>
          role ? (
            <Chip
              color={ROLE_COLOR_MAP[role]}
              label={tAdmins(`role.${role}`)}
              size="small"
              variant="outlined"
            />
          ) : (
            <EmptyCell />
          ),
        type: "singleSelect",
        valueOptions: enumOptions.role,
      },
      {
        field: "banned",
        filterOperators: enumFilterOperators,
        headerName: tAdmins("status.label"),
        renderCell: ({ row }: GridRenderCellParams<User>) => {
          const banned = isBanned(row);

          return (
            <Tooltip
              title={
                banned ? (
                  <StatusStack>
                    {row.banReason && row.banReason !== DEFAULT_BAN_REASON && (
                      <Typography variant="body2">
                        {tAdmins("status.banReason", {
                          value: row.banReason,
                        })}
                      </Typography>
                    )}
                    <Typography variant="body2">
                      {tAdmins("status.banExpires", {
                        value: row.banExpires
                          ? format.dateTime(new Date(row.banExpires), "short")
                          : tAdmins("status.permanent"),
                      })}
                    </Typography>
                  </StatusStack>
                ) : (
                  ""
                )
              }
            >
              <Chip
                color={banned ? "error" : "success"}
                icon={
                  banned ? (
                    <Block fontSize="small" />
                  ) : (
                    <CheckCircle fontSize="small" />
                  )
                }
                label={
                  banned ? tAdmins("status.banned") : tAdmins("status.active")
                }
                size="small"
                variant="outlined"
              />
            </Tooltip>
          );
        },
        type: "singleSelect",
        valueGetter: (_value, row: User) => String(isBanned(row)),
        valueOptions: enumOptions.banned,
      },
      {
        field: "emailSubscribed",
        filterOperators: enumFilterOperators,
        headerName: tAdmins("emailSubscribed.label"),
        renderCell: ({ row }: GridRenderCellParams<User>) => (
          <Chip
            color={row.emailSubscribed ? "primary" : "default"}
            icon={
              row.emailSubscribed ? (
                <MailOutlined fontSize="small" />
              ) : (
                <UnsubscribeOutlined fontSize="small" />
              )
            }
            label={
              row.emailSubscribed
                ? tAdmins("emailSubscribed.subscribed")
                : tAdmins("emailSubscribed.unsubscribed")
            }
            size="small"
            variant="outlined"
          />
        ),
        type: "singleSelect",
        valueGetter: (value: User["emailSubscribed"]) => String(!!value),
        valueOptions: enumOptions.emailSubscribed,
      },
      {
        field: "createdAt",
        filterOperators: dateFilterOperators,
        headerName: tAdmins("createdAt"),
        type: "date",
        valueFormatter: (value: Date) =>
          format.dateTime(new Date(value), "short"),
        valueGetter: (value: Date) => new Date(value),
      },
    ],
    [
      currentUserId,
      dateFilterOperators,
      enumFilterOperators,
      enumOptions,
      format,
      handleBanUser,
      handleImpersonateUser,
      handleRemoveUser,
      handleSetRole,
      handleSetUserPassword,
      handleUnbanUser,
      handleUpdateUser,
      hasOtherUser,
      hasSelectableRows,
      hasSessionUser,
      hasImpersonableUser,
      isSelectMode,
      isUserSelectable,
      router,
      tAdmins,
      tCommon,
      textFilterOperators,
    ],
  );

  return (
    <>
      <ToolbarStack direction="row">
        {!isSelectMode && (
          <>
            <Button
              disabled={loading}
              onClick={handleCreateUser}
              size="small"
              startIcon={<PersonAdd />}
              variant="contained"
            >
              {tAdmins("actions.createUser.title")}
            </Button>
            <Button
              disabled={!hasSelectableRows}
              onClick={handleEnterUserBatchRemoveMode}
              size="small"
              startIcon={<Delete />}
              variant="outlined"
            >
              {tAdmins("actions.batchRemoveUser.title")}
            </Button>
          </>
        )}
        {isSelectMode && (
          <>
            <Button
              onClick={handleCancelUserBatchRemove}
              size="small"
              startIcon={<Cancel />}
              variant="outlined"
            >
              {tAdmins("actions.batchRemoveUser.cancel.label")}
            </Button>
            <Button
              color="error"
              disabled={!selectedRows.length}
              onClick={handleSubmitUserBatchRemove}
              size="small"
              startIcon={<Delete />}
              variant="contained"
            >
              {tAdmins("actions.batchRemoveUser.submit.label", {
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

export default Admins;
