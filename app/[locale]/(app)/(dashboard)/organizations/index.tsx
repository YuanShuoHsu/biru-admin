// https://mui.com/x/react-data-grid/column-dimensions/#ColumnAutosizingAsync.tsx
// https://mui.com/x/react-data-grid/pagination/
// https://mui.com/x/react-data-grid/performance/
// https://mui.com/x/react-data-grid/server-side-data/

"use client";

import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useCallback, useMemo, useState } from "react";
import useSWR from "swr";

import CreateOrganizationDialog from "./CreateOrganizationDialog";
import DeleteOrganizationConfirm, {
  DELETE_ORGANIZATION_FORM_ID,
} from "./DeleteOrganizationConfirm";
import UpdateOrganizationDialog from "./UpdateOrganizationDialog";

import { toStoreDate } from "@/app/[locale]/(app)/(dashboard)/reports/definitions";

import DataGrid from "@/components/DataGrid";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";

import {
  useDefaultOrganizationSlug,
  useOrganizations,
} from "@/hooks/organizations";
import { useRowSelection } from "@/hooks/useRowSelection";
import { useSession } from "@/hooks/useSession";

import { useRouter } from "@/i18n/navigation";

import { authClient } from "@/lib/auth-client";

import {
  AddBusiness,
  Cancel,
  Delete,
  DoNotDisturbOn,
  Edit,
  ManageAccounts,
  PersonAdd,
  Storefront,
} from "@mui/icons-material";
import {
  Avatar,
  Button,
  Chip,
  DialogContentText,
  IconButton,
  Stack,
  styled,
  Tooltip,
} from "@mui/material";
import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";
import { useGridApiRef } from "@mui/x-data-grid";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  MyOrganization,
  OrganizationResponse,
} from "@/types/organizations";

import { stringAvatar } from "@/utils/avatar";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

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
  flexDirection: "row",
  alignItems: "center",
});

const StyledAvatar = styled(Avatar)({
  width: 24,
  height: 24,
  fontSize: 12,
});

const ToolbarStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(1),
}));

type OrganizationRow = MyOrganization | OrganizationResponse;

interface OrganizationsProps {
  loading?: boolean;
  organizations?: OrganizationResponse[];
  rows?: MyOrganization[];
}

const Organizations = ({
  loading = false,
  organizations: initialOrganizations = [],
  rows: initialRows = [],
}: OrganizationsProps) => {
  const [isSelectMode, setIsSelectMode] = useState(false);

  const apiRef = useGridApiRef();

  const isPlatformAdmin = useSession()?.user.role === "admin";

  const { mutate: mutateOrganizations } = useOrganizations();
  const { mutate: mutateDefaultOrganizationSlug } =
    useDefaultOrganizationSlug();

  const {
    data: rows = initialRows,
    mutate: mutateMyOrganizations,
    isValidating,
  } = useSWR<MyOrganization[]>(
    !loading && "/api/users/me/organizations",
    fetcher,
    {
      fallbackData: initialRows,
      onSuccess: () => {
        setTimeout(() => {
          apiRef.current?.autosizeColumns(autosizeOptions);
        }, 0);
      },
    },
  );

  const {
    data: organizations = initialOrganizations,
    mutate: mutateAllOrganizations,
  } = useSWR<OrganizationResponse[]>(
    !loading && isPlatformAdmin
      ? "/api/organizations?includeClosed=true"
      : null,
    fetcher,
    { fallbackData: initialOrganizations },
  );

  const myOrganizationsById = useMemo(
    () => new Map(rows.map((row) => [row.id, row])),
    [rows],
  );

  const gridRows = useMemo<OrganizationRow[]>(
    () => [
      ...rows,
      ...organizations.filter(({ id }) => !myOrganizationsById.has(id)),
    ],
    [myOrganizationsById, organizations, rows],
  );

  const mutate = useCallback(() => {
    mutateMyOrganizations();
    mutateAllOrganizations();
    mutateOrganizations();
    mutateDefaultOrganizationSlug();
  }, [
    mutateMyOrganizations,
    mutateAllOrganizations,
    mutateOrganizations,
    mutateDefaultOrganizationSlug,
  ]);

  const isOrganizationSelectable = useCallback(
    ({ deletable }: MyOrganization) => deletable,
    [],
  );

  const {
    clearRowSelection,
    hasSelectableRows,
    rowSelectionProps,
    selectedRows,
  } = useRowSelection({
    enabled: isSelectMode,
    isRowSelectable: isOrganizationSelectable,
    rows,
  });

  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const router = useRouter();

  const tOrganizations = useTranslations("organizations");

  const handleCreateOrganization = () => {
    setDialog({
      content: (
        <CreateOrganizationDialog
          mutate={mutate}
          organizations={organizations.filter(({ closedAt }) => !closedAt)}
        />
      ),
      formId: "create-organization-form",
      open: true,
      title: tOrganizations("actions.createOrganization.title"),
    });
  };

  const handleUpdateOrganization = useCallback(
    (organization: MyOrganization) => {
      setDialog({
        content: (
          <UpdateOrganizationDialog
            mutate={mutate}
            organization={organization}
          />
        ),
        formId: "update-organization-form",
        open: true,
        title: tOrganizations("actions.updateOrganization.title"),
      });
    },
    [mutate, setDialog, tOrganizations],
  );

  const handleDeleteOrganization = useCallback(
    ({ id, name }: MyOrganization) => {
      setDialog({
        content: (
          <DeleteOrganizationConfirm
            names={[name]}
            onDelete={async () => {
              await authClient.organization.delete(
                { organizationId: id },
                {
                  onError: ({ error: { message } }) => {
                    enqueueSnackbar(message, { variant: "error" });
                  },
                  onSuccess: () => {
                    const message = tOrganizations(
                      "actions.deleteOrganization.success",
                      { name },
                    );
                    enqueueSnackbar(message, { variant: "success" });
                  },
                },
              );

              mutate();
            }}
          />
        ),
        formId: DELETE_ORGANIZATION_FORM_ID,
        open: true,
        title: tOrganizations("actions.deleteOrganization.title"),
      });
    },
    [mutate, setDialog, tOrganizations],
  );

  const handleEnterOrganizationBatchDeleteMode = useCallback(() => {
    setIsSelectMode(true);
    setTimeout(() => apiRef.current?.autosizeColumns(autosizeOptions), 0);
  }, [apiRef]);

  const handleSubmitOrganizationBatchDelete = useCallback(() => {
    const count = selectedRows.length;

    setDialog({
      content: (
        <DeleteOrganizationConfirm
          names={selectedRows.map(({ name }) => name)}
          onDelete={async () => {
            try {
              await fetcher(`/api/organizations`, {
                method: "DELETE",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ids: selectedRows.map(({ id }) => id) }),
              });

              setIsSelectMode(false);
              clearRowSelection();

              setTimeout(
                () => apiRef.current?.autosizeColumns(autosizeOptions),
                0,
              );

              enqueueSnackbar(
                tOrganizations(
                  "actions.batchDeleteOrganization.submit.success",
                  {
                    count,
                  },
                ),
                {
                  variant: "success",
                },
              );
            } catch (error) {
              enqueueSnackbar(getErrorMessage(error), {
                variant: "error",
              });
            }

            mutate();
          }}
        />
      ),
      formId: DELETE_ORGANIZATION_FORM_ID,
      open: true,
      title: tOrganizations("actions.batchDeleteOrganization.submit.label", {
        count,
      }),
    });
  }, [
    apiRef,
    clearRowSelection,
    mutate,
    selectedRows,
    setDialog,
    tOrganizations,
  ]);

  const handleCancelOrganizationBatchDelete = useCallback(() => {
    setIsSelectMode(false);
    clearRowSelection();

    setTimeout(() => apiRef.current?.autosizeColumns(autosizeOptions), 0);
  }, [apiRef, clearRowSelection]);

  const handleToggleClosed = useCallback(
    ({ closedAt, id, name }: OrganizationRow) => {
      const action = closedAt ? "reopenOrganization" : "closeOrganization";

      setDialog({
        content: (
          <DialogContentText>
            {tOrganizations.rich(`actions.${action}.confirm`, {
              bold: (chunks) => <strong>{chunks}</strong>,
              name,
            })}
          </DialogContentText>
        ),
        onConfirm: async () => {
          try {
            await fetcher(
              `/api/organizations/${id}/${closedAt ? "reopen" : "close"}`,
              { method: "POST" },
            );

            enqueueSnackbar(
              tOrganizations(`actions.${action}.success`, { name }),
              {
                variant: "success",
              },
            );

            mutate();
          } catch (error) {
            enqueueSnackbar(getErrorMessage(error), { variant: "error" });
          }
        },
        open: true,
        title: tOrganizations(`actions.${action}.title`),
      });
    },
    [mutate, setDialog, tOrganizations],
  );

  const handleJoinOrganization = useCallback(
    ({ id, name }: OrganizationResponse) => {
      setDialog({
        content: (
          <DialogContentText>
            {tOrganizations.rich("actions.joinAsPlatformAdmin.confirm", {
              bold: (chunks) => <strong>{chunks}</strong>,
              name,
            })}
          </DialogContentText>
        ),
        onConfirm: async () => {
          try {
            await fetcher(
              `/api/organizations/${id}/platform-admin-membership`,
              { method: "POST" },
            );

            enqueueSnackbar(
              tOrganizations("actions.joinAsPlatformAdmin.success", { name }),
              { variant: "success" },
            );

            mutate();
          } catch (error) {
            enqueueSnackbar(getErrorMessage(error), { variant: "error" });
          }
        },
        open: true,
        title: tOrganizations("actions.joinAsPlatformAdmin.title"),
      });
    },
    [mutate, setDialog, tOrganizations],
  );

  const canUpdateOrganizations = rows.some(
    ({ canUpdate, closedAt }) => canUpdate && !closedAt,
  );
  const canDeleteOrganizations = rows.some(({ deletable }) => deletable);
  const hasMembershipColumn =
    gridRows.length > rows.length ||
    rows.some(({ joinedAsPlatformAdmin }) => joinedAsPlatformAdmin);

  const columns = useMemo<GridColDef[]>(
    () => [
      ...(!isSelectMode
        ? [
            {
              disableColumnMenu: true,
              disableExport: true,
              field: "actions",
              filterable: false,
              headerName: tOrganizations("actions.label"),
              renderCell: ({ row }: GridRenderCellParams<OrganizationRow>) => {
                const myOrganization = myOrganizationsById.get(row.id);

                if (!myOrganization)
                  return (
                    <ActionsStack direction="row">
                      {row.closedAt ? (
                        <Tooltip
                          title={tOrganizations(
                            "actions.reopenOrganization.title",
                          )}
                        >
                          <IconButton
                            onClick={(event) => {
                              event.stopPropagation();

                              handleToggleClosed(row);
                            }}
                            size="small"
                          >
                            <Storefront fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      ) : (
                        <Tooltip
                          title={tOrganizations(
                            "actions.joinAsPlatformAdmin.title",
                          )}
                        >
                          <IconButton
                            onClick={(event) => {
                              event.stopPropagation();

                              handleJoinOrganization(row);
                            }}
                            size="small"
                          >
                            <PersonAdd fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      )}
                    </ActionsStack>
                  );

                const {
                  canUpdate: canUpdateOrganization,
                  deletable: canDeleteOrganization,
                } = myOrganization;

                return (
                  <ActionsStack direction="row">
                    <Tooltip
                      title={tOrganizations("actions.manageOrganization.title")}
                    >
                      <IconButton
                        onClick={(event) => {
                          event.stopPropagation();

                          router.push(`/organizations/${row.slug}/members`);
                        }}
                        size="small"
                      >
                        <ManageAccounts fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    {canUpdateOrganizations && (
                      <Tooltip
                        title={tOrganizations(
                          "actions.updateOrganization.title",
                        )}
                      >
                        <StyledIconButton
                          onClick={(event) => {
                            event.stopPropagation();

                            handleUpdateOrganization(myOrganization);
                          }}
                          size="small"
                          visible={canUpdateOrganization && !row.closedAt}
                        >
                          <Edit fontSize="small" />
                        </StyledIconButton>
                      </Tooltip>
                    )}
                    {canDeleteOrganizations && (
                      <Tooltip
                        title={tOrganizations(
                          "actions.deleteOrganization.title",
                        )}
                      >
                        <StyledIconButton
                          color="error"
                          onClick={(event) => {
                            event.stopPropagation();

                            handleDeleteOrganization(myOrganization);
                          }}
                          size="small"
                          visible={canDeleteOrganization}
                        >
                          <Delete fontSize="small" />
                        </StyledIconButton>
                      </Tooltip>
                    )}
                    {isPlatformAdmin && (
                      <Tooltip
                        title={tOrganizations(
                          row.closedAt
                            ? "actions.reopenOrganization.title"
                            : "actions.closeOrganization.title",
                        )}
                      >
                        <IconButton
                          onClick={(event) => {
                            event.stopPropagation();

                            handleToggleClosed(row);
                          }}
                          size="small"
                        >
                          {row.closedAt ? (
                            <Storefront fontSize="small" />
                          ) : (
                            <DoNotDisturbOn fontSize="small" />
                          )}
                        </IconButton>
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
        field: "closedAt",
        headerName: tOrganizations("status.label"),
        renderCell: ({
          row: { closedAt, comingSoon },
          value,
        }: GridRenderCellParams<OrganizationRow>) => (
          <Chip
            color={closedAt ? "default" : comingSoon ? "info" : "success"}
            label={value}
            size="small"
          />
        ),
        valueGetter: (
          value: OrganizationRow["closedAt"],
          { comingSoon, openingDate }: OrganizationRow,
        ) => {
          if (value) return tOrganizations("status.closed");
          if (!comingSoon) return tOrganizations("status.open");

          return openingDate
            ? tOrganizations("status.opensOn", {
                date: format.dateTime(
                  toStoreDate(openingDate).toDate(),
                  "date",
                ),
              })
            : tOrganizations("status.comingSoon");
        },
      },
      ...(hasMembershipColumn
        ? [
            {
              field: "joinedAsPlatformAdmin",
              headerName: tOrganizations("membership.label"),
              renderCell: ({
                row: { id },
                value,
              }: GridRenderCellParams<OrganizationRow>) =>
                value && (
                  <Chip
                    color={myOrganizationsById.has(id) ? "primary" : "default"}
                    label={value}
                    size="small"
                    variant="outlined"
                  />
                ),
              valueGetter: (_value: unknown, { id }: OrganizationRow) => {
                const myOrganization = myOrganizationsById.get(id);

                if (!myOrganization)
                  return tOrganizations("membership.notJoined");

                return myOrganization.joinedAsPlatformAdmin
                  ? tOrganizations("membership.joinedAsPlatformAdmin")
                  : "";
              },
            },
          ]
        : []),
      {
        field: "logo",
        headerName: tOrganizations("logo"),
        renderCell: ({
          row: { logo, name, slug },
        }: GridRenderCellParams<MyOrganization>) => (
          <AvatarStack>
            <StyledAvatar
              alt={name}
              src={logo || undefined}
              {...stringAvatar(name, slug)}
            />
          </AvatarStack>
        ),
        resizable: false,
        sortable: false,
      },
      {
        field: "name",
        headerName: tOrganizations("name.label"),
      },
      {
        field: "slug",
        headerName: tOrganizations("slug.label"),
      },
      {
        field: "createdAt",
        headerName: tOrganizations("createdAt"),
        type: "dateTime",
        valueFormatter: (value: Date) => format.dateTime(value, "short"),
        valueGetter: (value: string) => new Date(value),
      },
    ],
    [
      canDeleteOrganizations,
      canUpdateOrganizations,
      format,
      handleDeleteOrganization,
      handleJoinOrganization,
      handleToggleClosed,
      handleUpdateOrganization,
      hasMembershipColumn,
      isPlatformAdmin,
      isSelectMode,
      myOrganizationsById,
      router,
      tOrganizations,
    ],
  );

  return (
    <>
      {(isPlatformAdmin || canDeleteOrganizations) && (
        <ToolbarStack direction="row">
          {!isSelectMode && (
            <>
              {isPlatformAdmin && (
                <Button
                  disabled={loading}
                  onClick={handleCreateOrganization}
                  size="small"
                  startIcon={<AddBusiness />}
                  variant="contained"
                >
                  {tOrganizations("actions.createOrganization.title")}
                </Button>
              )}
              {canDeleteOrganizations && (
                <Button
                  disabled={!hasSelectableRows}
                  onClick={handleEnterOrganizationBatchDeleteMode}
                  size="small"
                  startIcon={<Delete />}
                  variant="outlined"
                >
                  {tOrganizations("actions.batchDeleteOrganization.title")}
                </Button>
              )}
            </>
          )}
          {isSelectMode && (
            <>
              <Button
                onClick={handleCancelOrganizationBatchDelete}
                size="small"
                startIcon={<Cancel />}
                variant="outlined"
              >
                {tOrganizations("actions.batchDeleteOrganization.cancel.label")}
              </Button>
              <Button
                color="error"
                disabled={!selectedRows.length}
                onClick={handleSubmitOrganizationBatchDelete}
                size="small"
                startIcon={<Delete />}
                variant="contained"
              >
                {tOrganizations(
                  "actions.batchDeleteOrganization.submit.label",
                  { count: selectedRows.length },
                )}
              </Button>
            </>
          )}
        </ToolbarStack>
      )}
      <DataGrid
        {...DATA_GRID_PROPS}
        {...rowSelectionProps}
        apiRef={apiRef}
        columns={columns}
        loading={loading || isValidating}
        onPaginationModelChange={() =>
          apiRef.current?.autosizeColumns(autosizeOptions)
        }
        rows={gridRows}
      />
    </>
  );
};

export default Organizations;
