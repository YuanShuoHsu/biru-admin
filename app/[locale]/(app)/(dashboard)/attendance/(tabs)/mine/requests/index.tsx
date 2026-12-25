"use client";

import dayjs from "dayjs";
import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useCallback, useMemo } from "react";
import useSWR from "swr";

import RequestStatusChips from "../../../RequestStatusChips";
import LeaveDialog from "./LeaveDialog";
import ReturnDialog from "./ReturnDialog";

import DataGrid from "@/components/DataGrid";
import EmptyCell, { renderEmptyableCell } from "@/components/EmptyCell";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";
import { DEFAULT_PAGE_SIZE, getPageSizeOptions } from "@/constants/pagination";

import { useDataGridQueryState } from "@/hooks/useDataGridQueryState";
import {
  useDateFilterOperators,
  useEnumFilterOperators,
  useStringFilterOperators,
} from "@/hooks/useFilterOperators";

import {
  Add,
  AssignmentReturn,
  Cancel,
  Check,
  Close,
  Undo,
} from "@mui/icons-material";
import {
  Alert,
  Button,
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
  AttendanceLeaveCase,
  AttendanceLeaveType,
  AttendanceRequest,
  AttendanceRequestFilterField,
  AttendanceRequestPage,
  AttendanceRequestSortField,
} from "@/types/attendance";
import type { FilterOperator, SortDirection } from "@/types/dataGrid";
import type { Organization } from "@/types/organizations";

import {
  attendancePath,
  formatCounterpartShift,
  formatScheduledShift,
  formatShiftSwap,
  getReviewReason,
  getStatutoryLeaveName,
  isRevocationPending,
  isSwapInvitation,
  isUpcomingOvertime,
  isUpcomingRelease,
} from "@/utils/attendance";
import { getDataGridSearchParams } from "@/utils/dataGrid";
import {
  getAttendanceLeaveTypeNameEnumOptions,
  getAttendanceRequestEnumOptions,
} from "@/utils/enumOptions";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

const StyledStack = styled(Stack)(({ theme }) => ({
  height: "100%",
  alignItems: "center",
  gap: theme.spacing(1),
}));

const StyledIconButton = styled(IconButton, {
  shouldForwardProp: (prop) => prop !== "visible",
})<{ visible: boolean }>(({ visible }) => ({
  visibility: visible ? "visible" : "hidden",
}));

const withdrawActionOf = ({
  kind,
  status,
}: Pick<AttendanceRequest, "kind" | "status">) =>
  status !== "approved"
    ? "withdraw"
    : kind === "overtime"
      ? "cancelOvertime"
      : kind === "release"
        ? "cancelRelease"
        : "cancelLeave";

const isCancellable = (
  request: Pick<
    AttendanceRequest,
    "kind" | "openShiftStatus" | "startsAt" | "status"
  >,
) =>
  (request.kind === "leave" && request.status === "approved") ||
  isUpcomingOvertime(request) ||
  isUpcomingRelease(request);

const StyledButton = styled(Button)({
  alignSelf: "flex-start",
});

interface RequestsProps {
  enabled?: boolean;
  filterField?: AttendanceRequestFilterField;
  filterOperator?: FilterOperator;
  filterValue?: string;
  leaveCases?: AttendanceLeaveCase[];
  leaveTypes?: AttendanceLeaveType[];
  loading?: boolean;
  organization?: Organization;
  page?: number;
  pageSize?: number;
  quickFilterValue?: string;
  rowCount?: number;
  rows?: AttendanceRequest[];
  sortBy?: AttendanceRequestSortField;
  sortDirection?: SortDirection;
  terminated?: boolean;
}

const Requests = ({
  enabled = false,
  filterField,
  filterOperator,
  filterValue,
  leaveCases = [],
  leaveTypes = [],
  loading = false,
  organization,
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
  quickFilterValue,
  rowCount: initialRowCount = 0,
  rows: initialRows = [],
  sortBy,
  sortDirection,
  terminated = false,
}: RequestsProps) => {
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

  const dateFilterOperators = useDateFilterOperators();
  const enumFilterOperators = useEnumFilterOperators();
  const stringFilterOperators = useStringFilterOperators();

  const format = useFormatter();

  const apiRef = useGridApiRef();

  const tAttendance = useTranslations("attendance");

  const enumOptions = useMemo(
    () => ({
      ...getAttendanceRequestEnumOptions(tAttendance),
      ...getAttendanceLeaveTypeNameEnumOptions(tAttendance),
    }),
    [tAttendance],
  );

  const resource = attendancePath(organizationSlug, "me", "requests");

  const {
    data: { data: rows, total: rowCount } = {
      data: initialRows,
      total: initialRowCount,
    },
    isValidating,
    mutate,
  } = useSWR(
    enabled || terminated
      ? [resource, paginationModel, filterModel, sortModel]
      : null,
    () =>
      fetcher<AttendanceRequestPage>(
        `${resource}?${getDataGridSearchParams(paginationModel, filterModel, sortModel, enumOptions)}`,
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

  const handleCreateLeave = useCallback(
    () =>
      setDialog({
        confirmText: tAttendance("save"),
        content: (
          <LeaveDialog
            leaveCases={leaveCases}
            leaveTypes={leaveTypes}
            mutate={mutate}
            organizationSlug={organizationSlug}
          />
        ),
        formId: "attendance-leave-form",
        open: true,
        title: tAttendance("requests.actions.create"),
      }),
    [leaveCases, leaveTypes, mutate, organizationSlug, setDialog, tAttendance],
  );

  const handleReturn = useCallback(
    (request: AttendanceRequest) =>
      setDialog({
        confirmText: tAttendance("save"),
        content: (
          <ReturnDialog
            mutate={mutate}
            organizationSlug={organizationSlug}
            request={request}
          />
        ),
        formId: "attendance-return-form",
        open: true,
        title: tAttendance("parentalReturn"),
      }),
    [mutate, organizationSlug, setDialog, tAttendance],
  );

  const handleWithdraw = useCallback(
    ({
      endsAt,
      id,
      kind,
      leaveTypeName,
      leaveTypeStatutoryKind,
      startsAt,
      status,
    }: AttendanceRequest) => {
      const action = withdrawActionOf({ kind, status });

      const values = {
        name:
          leaveTypeName && leaveTypeStatutoryKind
            ? getStatutoryLeaveName(tAttendance, {
                name: leaveTypeName,
                statutoryKind: leaveTypeStatutoryKind,
              })
            : tAttendance(`kind.options.${kind}`),
        period: format.dateTimeRange(
          new Date(startsAt),
          new Date(endsAt),
          "dateTime",
        ),
      };

      setDialog({
        content: (
          <DialogContentText>
            {tAttendance.rich(`requests.actions.${action}.confirm`, {
              ...values,
              bold: (chunks) => <strong>{chunks}</strong>,
            })}
          </DialogContentText>
        ),
        onConfirm: async () => {
          try {
            await fetcher(
              attendancePath(
                organizationSlug,
                "org",
                `requests/${id}/withdraw`,
              ),
              { method: "PATCH" },
            );

            enqueueSnackbar(
              tAttendance(`requests.actions.${action}.success`, values),
              { variant: "success" },
            );
            mutate();
          } catch (error) {
            enqueueSnackbar(getErrorMessage(error), {
              variant: "error",
            });
          }
        },
        open: true,
        title: tAttendance(action),
      });
    },
    [format, mutate, organizationSlug, setDialog, tAttendance],
  );

  const handleReviewRevocation = useCallback(
    (
      { endsAt, id, kind, revocationReason, startsAt }: AttendanceRequest,
      status: "approved" | "rejected",
    ) => {
      const action =
        status === "approved" ? "approveRevocation" : "rejectRevocation";

      const values = {
        name: tAttendance(`kind.options.${kind}`),
        period: format.dateTimeRange(
          new Date(startsAt),
          new Date(endsAt),
          "dateTime",
        ),
      };

      setDialog({
        content: (
          <>
            <DialogContentText>
              {tAttendance.rich(`requests.actions.${action}.confirm`, {
                ...values,
                bold: (chunks) => <strong>{chunks}</strong>,
              })}
            </DialogContentText>
            <DialogContentText>
              {tAttendance("revocationNote", {
                reason: revocationReason ?? "",
              })}
            </DialogContentText>
          </>
        ),
        onConfirm: async () => {
          try {
            await fetcher(
              attendancePath(
                organizationSlug,
                "org",
                `requests/${id}/revocation`,
              ),
              {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ status }),
              },
            );

            enqueueSnackbar(
              tAttendance(`requests.actions.${action}.success`, values),
              { variant: "success" },
            );
            mutate();
          } catch (error) {
            enqueueSnackbar(getErrorMessage(error), {
              variant: "error",
            });
          }
        },
        open: true,
        title: tAttendance(action),
      });
    },
    [format, mutate, organizationSlug, setDialog, tAttendance],
  );

  const handleReviewSwap = useCallback(
    (request: AttendanceRequest, status: "approved" | "rejected") => {
      const action = status === "approved" ? "approveSwap" : "rejectSwap";

      const values = {
        name: request.employeeName,
        ownPeriod: formatCounterpartShift(format, request),
        period: formatScheduledShift(format, request),
      };

      setDialog({
        content: (
          <>
            <DialogContentText>
              {tAttendance.rich(`requests.actions.${action}.confirm`, {
                ...values,
                bold: (chunks) => <strong>{chunks}</strong>,
              })}
            </DialogContentText>
            <DialogContentText>{request.reason}</DialogContentText>
          </>
        ),
        onConfirm: async () => {
          try {
            await fetcher(
              attendancePath(
                organizationSlug,
                "org",
                `shift-swaps/${request.id}/counterpart`,
              ),
              {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ status }),
              },
            );

            enqueueSnackbar(
              tAttendance(`requests.actions.${action}.success`, values),
              { variant: "success" },
            );
          } catch (error) {
            enqueueSnackbar(getErrorMessage(error), {
              variant: "error",
            });
          }

          mutate();
        },
        open: true,
        title: tAttendance(action),
      });
    },
    [format, mutate, organizationSlug, setDialog, tAttendance],
  );

  const date = useCallback(
    (value: string) => format.dateTime(new Date(value), "dateTime"),
    [format],
  );

  const leaveTypeOptions = useMemo(
    () =>
      leaveTypes.map((leaveType) => ({
        label: getStatutoryLeaveName(tAttendance, leaveType),
        value: leaveType.name,
      })),
    [leaveTypes, tAttendance],
  );

  const columns = useMemo<GridColDef[]>(
    () => [
      {
        disableColumnMenu: true,
        disableExport: true,
        field: "actions",
        filterable: false,
        headerName: tAttendance("actions"),
        renderCell: ({ row }: GridRenderCellParams<AttendanceRequest>) =>
          !terminated && isRevocationPending(row) ? (
            <StyledStack direction="row">
              <Tooltip title={tAttendance("approveRevocation")}>
                <IconButton
                  color="success"
                  onClick={() => handleReviewRevocation(row, "approved")}
                  size="small"
                >
                  <Check fontSize="small" />
                </IconButton>
              </Tooltip>
              <Tooltip title={tAttendance("rejectRevocation")}>
                <IconButton
                  color="error"
                  onClick={() => handleReviewRevocation(row, "rejected")}
                  size="small"
                >
                  <Close fontSize="small" />
                </IconButton>
              </Tooltip>
            </StyledStack>
          ) : !terminated && isSwapInvitation(row) ? (
            <StyledStack direction="row">
              <Tooltip title={tAttendance("approveSwap")}>
                <IconButton
                  color="success"
                  onClick={() => handleReviewSwap(row, "approved")}
                  size="small"
                >
                  <Check fontSize="small" />
                </IconButton>
              </Tooltip>
              <Tooltip title={tAttendance("rejectSwap")}>
                <IconButton
                  color="error"
                  onClick={() => handleReviewSwap(row, "rejected")}
                  size="small"
                >
                  <Close fontSize="small" />
                </IconButton>
              </Tooltip>
            </StyledStack>
          ) : row.status === "pending" ||
            row.status === "counterpartPending" ||
            (!terminated && isCancellable(row)) ? (
            <StyledStack direction="row">
              <Tooltip
                title={tAttendance(
                  row.returnPending
                    ? "errors.parentalReturnPending"
                    : "parentalReturn",
                )}
              >
                <span>
                  <StyledIconButton
                    disabled={row.returnPending}
                    onClick={() => handleReturn(row)}
                    size="small"
                    visible={
                      row.status === "approved" &&
                      !!row.parentalMode &&
                      dayjs(row.endsAt).isAfter(dayjs())
                    }
                  >
                    <AssignmentReturn fontSize="small" />
                  </StyledIconButton>
                </span>
              </Tooltip>
              <Tooltip
                title={tAttendance(
                  row.returnPending
                    ? "errors.parentalReturnPending"
                    : withdrawActionOf(row),
                )}
              >
                <span>
                  <IconButton
                    color={row.status === "approved" ? "error" : undefined}
                    disabled={row.returnPending}
                    onClick={() => handleWithdraw(row)}
                    size="small"
                  >
                    {row.status === "approved" ? (
                      <Cancel fontSize="small" />
                    ) : (
                      <Undo fontSize="small" />
                    )}
                  </IconButton>
                </span>
              </Tooltip>
            </StyledStack>
          ) : null,
        resizable: false,
        sortable: false,
      },
      {
        field: "kind",
        filterOperators: enumFilterOperators,
        headerName: tAttendance("kind.label"),
        type: "singleSelect",
        valueOptions: enumOptions.kind,
      },
      {
        field: "leaveTypeName",
        filterOperators: enumFilterOperators,
        headerName: tAttendance("leaveType.label"),
        renderCell: ({
          row: { leaveTypeName, leaveTypeStatutoryKind },
        }: GridRenderCellParams<AttendanceRequest>) =>
          leaveTypeName && leaveTypeStatutoryKind ? (
            getStatutoryLeaveName(tAttendance, {
              name: leaveTypeName,
              statutoryKind: leaveTypeStatutoryKind,
            })
          ) : (
            <EmptyCell />
          ),
        type: "singleSelect",
        valueOptions: leaveTypeOptions,
      },
      {
        field: "startsAt",
        filterOperators: dateFilterOperators,
        headerName: tAttendance("startsAt"),
        valueFormatter: (value: string) => date(value),
      },
      {
        field: "endsAt",
        filterOperators: dateFilterOperators,
        headerName: tAttendance("endsAt"),
        valueFormatter: (value: string) => date(value),
      },
      {
        field: "counterpartEmployeeName",
        filterable: false,
        headerName: tAttendance("swap.counterpart"),
        renderCell: renderEmptyableCell,
        sortable: false,
        valueGetter: (_value, row: AttendanceRequest) =>
          formatShiftSwap(tAttendance, format, row),
      },
      {
        field: "status",
        filterOperators: enumFilterOperators,
        headerName: tAttendance("status.label"),
        type: "singleSelect",
        valueOptions: enumOptions.status,
        renderCell: ({ row }: GridRenderCellParams<AttendanceRequest>) => (
          <RequestStatusChips request={row} />
        ),
      },
      {
        field: "reason",
        filterOperators: stringFilterOperators,
        headerName: tAttendance("reason.label"),
        maxWidth: 320,
        renderCell: renderEmptyableCell,
      },
      {
        field: "reviewReason",
        filterOperators: stringFilterOperators,
        headerName: tAttendance("reviewReason"),
        maxWidth: 320,
        renderCell: renderEmptyableCell,
        valueGetter: (_value, row: AttendanceRequest) =>
          getReviewReason(tAttendance, row),
      },
      {
        field: "revocationReason",
        filterOperators: stringFilterOperators,
        headerName: tAttendance("revocationReason"),
        maxWidth: 320,
        renderCell: renderEmptyableCell,
      },
    ],
    [
      date,
      dateFilterOperators,
      enumFilterOperators,
      enumOptions.kind,
      enumOptions.status,
      format,
      handleReturn,
      handleReviewRevocation,
      handleReviewSwap,
      handleWithdraw,
      leaveTypeOptions,
      stringFilterOperators,
      tAttendance,
      terminated,
    ],
  );

  return (
    <>
      {!loading && !enabled && (
        <Alert severity="info">
          {tAttendance(
            terminated ? "requests.terminated" : "errors.employeeNotEnabled",
          )}
        </Alert>
      )}
      <StyledButton
        disabled={!enabled}
        onClick={handleCreateLeave}
        size="small"
        startIcon={<Add />}
        variant="contained"
      >
        {tAttendance("requests.actions.create")}
      </StyledButton>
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
            exportDateField: "startsAt",
          },
        }}
      />
    </>
  );
};

export default Requests;
