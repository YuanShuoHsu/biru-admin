"use client";

import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useCallback, useMemo } from "react";
import useSWR from "swr";

import ReadersDialog from "../ReadersDialog";
import AnnouncementDialog, { ANNOUNCEMENT_FORM_ID } from "./AnnouncementDialog";

import { toStoreDate } from "@/app/[locale]/(app)/(dashboard)/reports/definitions";

import DataGrid from "@/components/DataGrid";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";
import { getPageSizeOptions } from "@/constants/pagination";

import { useDataGridQueryState } from "@/hooks/useDataGridQueryState";

import { Add, Delete, Edit, Groups } from "@mui/icons-material";
import {
  Button,
  Chip,
  type ChipProps,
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
  Announcement,
  AnnouncementListResponse,
  AnnouncementStatus,
  AnnouncementTeam,
} from "@/types/bulletin";

import {
  getAnnouncementsPageUrl,
  getAnnouncementsUrl,
  getEditableAnnouncementUrl,
} from "@/utils/bulletin";
import { fetcher } from "@/utils/fetcher";

const ActionsStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(0.5),
  height: "100%",
}));

const ToolbarStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

const STATUS_COLORS: Record<AnnouncementStatus, ChipProps["color"]> = {
  active: "success",
  ended: "default",
  scheduled: "info",
};

interface AnnouncementManagementProps {
  closed: boolean;
  isPlatformAdmin: boolean;
  organizationSlug: string;
  page: number;
  pageSize: number;
  rowCount: number;
  rows: Announcement[];
  teams: AnnouncementTeam[];
}

const AnnouncementManagement = ({
  closed,
  isPlatformAdmin,
  organizationSlug,
  page,
  pageSize,
  rowCount: initialRowCount,
  rows: initialRows,
  teams,
}: AnnouncementManagementProps) => {
  const { handlePaginationModelChange, paginationModel } =
    useDataGridQueryState({ page, pageSize });

  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const apiRef = useGridApiRef();

  const tBulletin = useTranslations("bulletin.manage");
  const tCommon = useTranslations("common");
  const tReaders = useTranslations("bulletin.readers");

  const {
    data: { data: rows, total: rowCount } = {
      data: initialRows,
      total: initialRowCount,
    },
    isValidating,
    mutate,
  } = useSWR<AnnouncementListResponse>(
    getAnnouncementsPageUrl(organizationSlug, paginationModel),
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

  const handleAnnouncementDialog = useCallback(
    (announcement?: Announcement) =>
      setDialog({
        content: (
          <AnnouncementDialog
            announcement={announcement}
            canSendToAllStores={isPlatformAdmin}
            mutate={mutate}
            organizationSlug={organizationSlug}
            teams={teams}
          />
        ),
        formId: ANNOUNCEMENT_FORM_ID,
        open: true,
        title: tBulletin(announcement ? "update.title" : "create.title"),
      }),
    [isPlatformAdmin, mutate, organizationSlug, setDialog, tBulletin, teams],
  );

  const handleRemove = useCallback(
    (announcement: Announcement) =>
      setDialog({
        content: (
          <DialogContentText>
            {tBulletin.rich(
              announcement.isBrandWide
                ? "remove.confirmBrandWide"
                : "remove.confirm",
              {
                bold: (chunks) => <strong>{chunks}</strong>,
                title: announcement.title,
              },
            )}
          </DialogContentText>
        ),
        onConfirm: async () => {
          try {
            await fetcher(
              getEditableAnnouncementUrl(organizationSlug, announcement),
              { method: "DELETE" },
            );

            enqueueSnackbar(tBulletin("remove.success"), {
              variant: "success",
            });
          } finally {
            await mutate();
          }
        },
        open: true,
        title: tBulletin("remove.title"),
      }),
    [mutate, organizationSlug, setDialog, tBulletin],
  );

  const handleViewReaders = useCallback(
    ({ id, title }: Announcement) =>
      setDialog({
        cancelText: tReaders("close"),
        content: (
          <ReadersDialog
            url={`${getAnnouncementsUrl(organizationSlug)}/${id}/readers`}
          />
        ),
        open: true,
        showConfirm: false,
        title: tCommon("titleWithTarget", {
          target: title,
          title: tReaders("title"),
        }),
      }),
    [organizationSlug, setDialog, tCommon, tReaders],
  );

  const columns = useMemo<GridColDef[]>(() => {
    const formatDate = (value: string | null) =>
      value ? format.dateTime(toStoreDate(value).toDate(), "date") : "";

    return [
      {
        disableColumnMenu: true,
        disableExport: true,
        field: "actions",
        headerName: tBulletin("actions"),
        renderCell: ({ row }: GridRenderCellParams<Announcement>) => {
          const canEdit = !closed && (!row.isBrandWide || isPlatformAdmin);

          return (
            <ActionsStack direction="row">
              {canEdit && (
                <Tooltip title={tBulletin("update.title")}>
                  <IconButton
                    onClick={() => handleAnnouncementDialog(row)}
                    size="small"
                  >
                    <Edit fontSize="small" />
                  </IconButton>
                </Tooltip>
              )}
              {row.requiresRead && (
                <Tooltip title={tReaders("title")}>
                  <IconButton
                    onClick={() => handleViewReaders(row)}
                    size="small"
                  >
                    <Groups fontSize="small" />
                  </IconButton>
                </Tooltip>
              )}
              {canEdit && (
                <Tooltip title={tBulletin("remove.title")}>
                  <IconButton
                    color="error"
                    onClick={() => handleRemove(row)}
                    size="small"
                  >
                    <Delete fontSize="small" />
                  </IconButton>
                </Tooltip>
              )}
            </ActionsStack>
          );
        },
        resizable: false,
      },
      { field: "title", headerName: tBulletin("title") },
      {
        field: "status",
        headerName: tBulletin("status.label"),
        renderCell: ({
          value,
        }: GridRenderCellParams<Announcement, AnnouncementStatus>) =>
          value && (
            <Chip
              color={STATUS_COLORS[value]}
              label={tBulletin(`status.${value}`)}
              size="small"
            />
          ),
      },
      {
        field: "teams",
        headerName: tBulletin("audience.label"),
        valueGetter: (
          _value,
          { isBrandWide, teamIds, teams }: Announcement,
        ) => {
          if (isBrandWide) return tBulletin("audience.allStores");
          if (!teamIds.length) return tBulletin("audience.wholeStore");

          return [
            ...teams.map(({ name }) => name),
            ...(teams.length < teamIds.length
              ? [tBulletin("audience.deletedTeam")]
              : []),
          ].join(tCommon("delimiter"));
        },
      },
      {
        field: "readCount",
        headerName: tBulletin("readCount"),
        valueGetter: (
          _value,
          { audienceCount, readCount, requiresRead }: Announcement,
        ) =>
          requiresRead
            ? `${readCount}${tCommon("slash")}${audienceCount}`
            : tBulletin("readNotRequired"),
      },
      {
        field: "startsOn",
        headerName: tBulletin("startsOn"),
        valueFormatter: formatDate,
      },
      {
        field: "endsOn",
        headerName: tBulletin("endsOn"),
        valueFormatter: formatDate,
      },
      { field: "createdByName", headerName: tBulletin("createdBy") },
    ];
  }, [
    closed,
    format,
    handleAnnouncementDialog,
    handleRemove,
    handleViewReaders,
    isPlatformAdmin,
    tBulletin,
    tCommon,
    tReaders,
  ]);

  return (
    <>
      <ToolbarStack direction="row">
        <Button
          disabled={closed}
          onClick={() => handleAnnouncementDialog()}
          size="small"
          startIcon={<Add />}
          variant="contained"
        >
          {tBulletin("create.title")}
        </Button>
      </ToolbarStack>
      <DataGrid
        {...DATA_GRID_PROPS}
        apiRef={apiRef}
        columns={columns}
        disableColumnFilter
        disableColumnSorting
        loading={isValidating}
        onPaginationModelChange={handlePaginationModelChange}
        pageSizeOptions={getPageSizeOptions(paginationModel.pageSize)}
        paginationMode="server"
        paginationModel={paginationModel}
        rowCount={rowCount}
        rows={rows}
        slotProps={{
          ...DATA_GRID_PROPS.slotProps,
          toolbar: { disableQuickFilter: true },
        }}
      />
    </>
  );
};

export default AnnouncementManagement;
