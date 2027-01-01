"use client";

import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useCallback, useMemo } from "react";
import useSWR from "swr";

import WaitlistTicketDialog, {
  WAITLIST_TICKET_FORM_ID,
} from "../../WaitlistTicketDialog";

import AuditLogButton from "@/components/AuditLogButton";
import DataGrid from "@/components/DataGrid";
import { renderEmptyableCell } from "@/components/EmptyCell";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";
import { DEFAULT_PAGE_SIZE, getPageSizeOptions } from "@/constants/pagination";
import { WAITLIST_STATUS_COLORS } from "@/constants/waitlist";

import { useDataGridQueryState } from "@/hooks/useDataGridQueryState";
import {
  useDateFilterOperators,
  useEnumFilterOperators,
  useNumberFilterOperators,
  useStringFilterOperators,
} from "@/hooks/useFilterOperators";

import { Edit } from "@mui/icons-material";
import { Chip, IconButton, Stack, Tooltip } from "@mui/material";
import { styled } from "@mui/material/styles";
import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";
import { useGridApiRef } from "@mui/x-data-grid";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { FilterOperator, SortDirection } from "@/types/dataGrid";
import type { Organization } from "@/types/organizations";
import type {
  AdminWaitlistResponse,
  WaitlistTicketFilterField,
  WaitlistTicketListItem,
  WaitlistTicketListResponse,
  WaitlistTicketSortField,
} from "@/types/waitlist";

import { getDataGridSearchParams } from "@/utils/dataGrid";
import { getWaitlistEnumOptions } from "@/utils/enumOptions";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

const ActionsStack = styled(Stack)(({ theme }) => ({
  height: "100%",
  alignItems: "center",
  gap: theme.spacing(0.5),
}));

const StyledIconButton = styled(IconButton, {
  shouldForwardProp: (prop) => prop !== "visible",
})<{ visible: boolean }>(({ visible }) => ({
  visibility: visible ? "visible" : "hidden",
}));

const isEditable = ({ status }: Pick<WaitlistTicketListItem, "status">) =>
  status === "waiting" || status === "called";

interface WaitlistTicketsProps {
  canUpdate?: boolean;
  canViewAuditLog?: boolean;
  filterField?: WaitlistTicketFilterField;
  filterOperator?: FilterOperator;
  filterValue?: string;
  loading?: boolean;
  organization?: Organization;
  page?: number;
  pageSize?: number;
  quickFilterValue?: string;
  rowCount?: number;
  rows?: WaitlistTicketListItem[];
  sortBy?: WaitlistTicketSortField;
  sortDirection?: SortDirection;
}

const WaitlistTickets = ({
  canUpdate = false,
  canViewAuditLog = false,
  filterField,
  filterOperator,
  filterValue,
  loading = false,
  organization,
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
  quickFilterValue,
  rowCount: initialRowCount = 0,
  rows: initialRows = [],
  sortBy,
  sortDirection,
}: WaitlistTicketsProps) => {
  const organizationSlug = organization?.slug ?? "";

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

  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const apiRef = useGridApiRef();

  const tCommon = useTranslations("common");
  const tWaitlist = useTranslations("waitlist");

  const enumOptions = useMemo(
    () => getWaitlistEnumOptions(tWaitlist),
    [tWaitlist],
  );

  const {
    data: { data: rows, total: rowCount } = {
      data: initialRows,
      total: initialRowCount,
    },
    isValidating,
    mutate,
  } = useSWR(
    !loading && [
      `/api/organizations/${organizationSlug}/waitlist/tickets/list`,
      filterModel.items[0]?.field,
      filterModel.items[0]?.operator,
      filterModel.items[0]?.value,
      filterModel.quickFilterValues,
      paginationModel.page,
      paginationModel.pageSize,
      sortModel,
    ],
    async ([url]) =>
      fetcher<WaitlistTicketListResponse>(
        `${url}?${getDataGridSearchParams(
          paginationModel,
          filterModel,
          sortModel,
          enumOptions,
        )}`,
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

  const stringFilterOperators = useStringFilterOperators();
  const enumFilterOperators = useEnumFilterOperators();
  const dateFilterOperators = useDateFilterOperators();
  const numberFilterOperators = useNumberFilterOperators();

  const handleEditDialog = useCallback(
    async (ticket: WaitlistTicketListItem) => {
      const waitlist = await fetcher<AdminWaitlistResponse>(
        `/api/organizations/${organizationSlug}/waitlist/tickets`,
      ).catch((error) => {
        enqueueSnackbar(getErrorMessage(error), { variant: "error" });
      });
      if (!waitlist) return;

      const current = waitlist.tickets.find(({ id }) => id === ticket.id);

      if (!current || !isEditable(current)) {
        enqueueSnackbar(
          tWaitlist("edit.unavailable", { ticketNumber: ticket.ticketNumber }),
          { variant: "warning" },
        );
        mutate();
        return;
      }

      setDialog({
        content: (
          <WaitlistTicketDialog
            groups={waitlist.groups}
            mutate={() => mutate()}
            organizationSlug={organizationSlug}
            ticket={current}
          />
        ),
        formId: WAITLIST_TICKET_FORM_ID,
        open: true,
        title: tCommon("titleWithTarget", {
          target: current.ticketNumber,
          title: tWaitlist("edit.label"),
        }),
      });
    },
    [mutate, organizationSlug, setDialog, tCommon, tWaitlist],
  );

  const hasEditable = useMemo(
    () => canUpdate && rows.some(isEditable),
    [canUpdate, rows],
  );

  const columns = useMemo<GridColDef[]>(() => {
    const formatSameDayTime = (
      value: string | null,
      { createdAt }: WaitlistTicketListItem,
    ) => {
      if (!value) return "";

      const date = new Date(value);
      const isSameDay =
        format.dateTime(date, "date") ===
        format.dateTime(new Date(createdAt), "date");

      return format.dateTime(date, isSameDay ? "time" : "compact");
    };

    return [
      ...(hasEditable || canViewAuditLog
        ? [
            {
              disableColumnMenu: true,
              disableExport: true,
              field: "actions",
              filterable: false,
              headerName: tWaitlist("list.actions"),
              renderCell: ({
                row,
              }: GridRenderCellParams<WaitlistTicketListItem>) => (
                <ActionsStack direction="row">
                  {hasEditable && (
                    <Tooltip title={tWaitlist("edit.label")}>
                      <StyledIconButton
                        onClick={() => {
                          if (isEditable(row)) handleEditDialog(row);
                        }}
                        size="small"
                        visible={isEditable(row)}
                      >
                        <Edit fontSize="small" />
                      </StyledIconButton>
                    </Tooltip>
                  )}
                  {canViewAuditLog && <AuditLogButton resourceId={row.id} />}
                </ActionsStack>
              ),
              resizable: false,
              sortable: false,
            },
          ]
        : []),
      {
        field: "ticketNumber",
        filterOperators: stringFilterOperators,
        headerName: tWaitlist("list.ticketNumber"),
      },
      {
        field: "status",
        filterOperators: enumFilterOperators,
        headerName: tWaitlist("list.status"),
        renderCell: ({
          row: { status },
        }: GridRenderCellParams<WaitlistTicketListItem>) => (
          <Chip
            color={WAITLIST_STATUS_COLORS[status]}
            label={tWaitlist(`status.${status}`)}
            size="small"
            variant="outlined"
          />
        ),
        type: "singleSelect",
        valueOptions: enumOptions.status,
      },
      {
        field: "partySize",
        filterOperators: numberFilterOperators,
        headerName: tWaitlist("list.partySize"),
      },
      {
        field: "name",
        filterOperators: stringFilterOperators,
        headerName: tWaitlist("list.name"),
        renderCell: renderEmptyableCell,
      },
      {
        field: "phoneNumber",
        filterOperators: stringFilterOperators,
        headerName: tWaitlist("list.phoneNumber"),
        renderCell: renderEmptyableCell,
      },
      {
        field: "email",
        filterOperators: stringFilterOperators,
        headerName: tWaitlist("list.email"),
        renderCell: renderEmptyableCell,
      },
      {
        field: "createdAt",
        filterOperators: dateFilterOperators,
        headerName: tWaitlist("list.createdAt"),
        valueFormatter: (value: string) =>
          format.dateTime(new Date(value), "short"),
      },
      {
        field: "calledAt",
        filterOperators: dateFilterOperators,
        headerName: tWaitlist("list.calledAt"),
        renderCell: renderEmptyableCell,
        valueFormatter: formatSameDayTime,
      },
      {
        field: "confirmedAt",
        filterOperators: dateFilterOperators,
        headerName: tWaitlist("list.confirmedAt"),
        renderCell: renderEmptyableCell,
        valueFormatter: formatSameDayTime,
      },
      {
        field: "endedAt",
        filterOperators: dateFilterOperators,
        headerName: tWaitlist("list.endedAt"),
        renderCell: renderEmptyableCell,
        valueFormatter: formatSameDayTime,
      },
    ];
  }, [
    canViewAuditLog,
    dateFilterOperators,
    enumFilterOperators,
    enumOptions,
    format,
    handleEditDialog,
    hasEditable,
    numberFilterOperators,
    stringFilterOperators,
    tWaitlist,
  ]);

  return (
    <DataGrid
      {...DATA_GRID_PROPS}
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
      slotProps={{
        ...DATA_GRID_PROPS.slotProps,
        toolbar: {
          exportDateField: "createdAt",
        },
      }}
    />
  );
};

export default WaitlistTickets;
