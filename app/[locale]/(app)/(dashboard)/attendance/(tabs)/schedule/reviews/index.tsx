"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useCallback, useMemo, useState } from "react";
import useSWR, { mutate as mutateCache } from "swr";

import BatchReviewDialog from "../../../BatchReviewDialog";
import LeaveCaseDialog from "../../../LeaveCaseDialog";
import RequestStatusChips from "../../../RequestStatusChips";
import ReviewDialog from "./ReviewDialog";
import RevocationDialog from "./RevocationDialog";

import AuditLogButton from "@/components/AuditLogButton";
import DataGrid from "@/components/DataGrid";
import EmptyCell, { renderEmptyableCell } from "@/components/EmptyCell";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";
import { DEFAULT_PAGE_SIZE, getPageSizeOptions } from "@/constants/pagination";

import { attendanceReviewCountsKey } from "@/hooks/useAttendanceReviewCounts";
import { useDataGridQueryState } from "@/hooks/useDataGridQueryState";
import {
  useDateFilterOperators,
  useEnumFilterOperators,
  useStringFilterOperators,
} from "@/hooks/useFilterOperators";

import { Check, Close, EventBusy } from "@mui/icons-material";
import { Button, IconButton, Stack, Tooltip } from "@mui/material";
import { styled } from "@mui/material/styles";
import type {
  GridColDef,
  GridRenderCellParams,
  GridRowSelectionModel,
} from "@mui/x-data-grid";
import { useGridApiRef } from "@mui/x-data-grid";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  AttendanceEmployeeSummary,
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
  formatShiftSwap,
  getReviewReason,
  getStatutoryLeaveName,
  isRevocationPending,
  isUpcomingOvertime,
} from "@/utils/attendance";
import { getDataGridSearchParams, getSelectedRows } from "@/utils/dataGrid";
import {
  getAttendanceLeaveTypeNameEnumOptions,
  getAttendanceRequestEnumOptions,
} from "@/utils/enumOptions";
import { fetcher } from "@/utils/fetcher";

const StyledStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(1),
  height: "100%",
}));

const ToolbarStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  flexWrap: "wrap",
  gap: theme.spacing(2),
}));

interface ReviewsProps {
  canGrantLeaveCase?: boolean;
  canReview?: boolean;
  canReviewOwn?: boolean;
  canViewAuditLog?: boolean;
  employeeId?: string;
  employees?: AttendanceEmployeeSummary[];
  filterField?: AttendanceRequestFilterField;
  filterOperator?: FilterOperator;
  filterValue?: string;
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
}

const Reviews = ({
  canGrantLeaveCase = false,
  canReview = false,
  canReviewOwn = false,
  canViewAuditLog = false,
  employeeId,
  employees = [],
  filterField,
  filterOperator,
  filterValue,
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
}: ReviewsProps) => {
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

  const [rowSelectionModel, setRowSelectionModel] =
    useState<GridRowSelectionModel>({ ids: new Set(), type: "include" });

  const { setDialog } = useDialogStore((state) => state);

  const dateFilterOperators = useDateFilterOperators();
  const enumFilterOperators = useEnumFilterOperators();
  const stringFilterOperators = useStringFilterOperators();

  const apiRef = useGridApiRef();

  const format = useFormatter();

  const tAttendance = useTranslations("attendance");
  const tCommon = useTranslations("common");

  const enumOptions = useMemo(
    () => ({
      ...getAttendanceRequestEnumOptions(tAttendance),
      ...getAttendanceLeaveTypeNameEnumOptions(tAttendance),
    }),
    [tAttendance],
  );

  const date = useCallback(
    (value: string) => format.dateTime(new Date(value), "dateTime"),
    [format],
  );

  const base = attendancePath(organizationSlug, "org", "requests");

  const {
    data: { data: rows, total: rowCount } = {
      data: initialRows,
      total: initialRowCount,
    },
    isValidating,
    mutate,
  } = useSWR(
    !loading && [base, paginationModel, filterModel, sortModel],
    () =>
      fetcher<AttendanceRequestPage>(
        `${base}?${getDataGridSearchParams(paginationModel, filterModel, sortModel, enumOptions)}`,
      ),
    {
      fallbackData: { data: initialRows, total: initialRowCount },
      keepPreviousData: true,
      onSuccess: () => {
        setTimeout(() => {
          apiRef.current?.autosizeColumns(autosizeOptions);
        }, 0);
        mutateCache(attendanceReviewCountsKey(organizationSlug));
      },
    },
  );

  const reviewTitle = useCallback(
    (request: AttendanceRequest, status: "approved" | "rejected") =>
      tAttendance(
        request.status === "cancellationPending"
          ? status === "approved"
            ? "approveCancellation"
            : "rejectCancellation"
          : status === "approved"
            ? "approve"
            : "reject",
      ),
    [tAttendance],
  );

  const requestName = useCallback(
    ({ kind, leaveTypeName, leaveTypeStatutoryKind }: AttendanceRequest) =>
      leaveTypeName && leaveTypeStatutoryKind
        ? getStatutoryLeaveName(tAttendance, {
            name: leaveTypeName,
            statutoryKind: leaveTypeStatutoryKind,
          })
        : tAttendance(`kind.options.${kind}`),
    [tAttendance],
  );

  const handleReview = useCallback(
    (request: AttendanceRequest, status: "approved" | "rejected") => {
      const grantsLeaveCase =
        canGrantLeaveCase &&
        status === "approved" &&
        request.status === "pending" &&
        !request.leaveCaseId &&
        !!leaveTypes.find(({ id }) => id === request.leaveTypeId)?.eventLeave;

      setDialog({
        confirmText: tAttendance(status === "approved" ? "approve" : "reject"),
        content: grantsLeaveCase ? (
          <LeaveCaseDialog
            employees={employees}
            leaveTypes={leaveTypes}
            mutate={mutate}
            organizationSlug={organizationSlug}
            parentalChildren={[]}
            request={request}
          />
        ) : (
          <ReviewDialog
            leaveTypes={leaveTypes}
            mutate={mutate}
            organizationSlug={organizationSlug}
            request={request}
            status={status}
          />
        ),
        formId: grantsLeaveCase
          ? "attendance-leave-case-form"
          : "attendance-review-form",
        open: true,
        title: reviewTitle(request, status),
      });
    },
    [
      canGrantLeaveCase,
      employees,
      leaveTypes,
      mutate,
      organizationSlug,
      reviewTitle,
      setDialog,
      tAttendance,
    ],
  );

  const handleRevoke = useCallback(
    (request: AttendanceRequest) =>
      setDialog({
        confirmText: tAttendance("save"),
        content: (
          <RevocationDialog
            mutate={mutate}
            organizationSlug={organizationSlug}
            request={request}
          />
        ),
        formId: "attendance-revocation-form",
        open: true,
        title: tAttendance("revokeOvertime"),
      }),
    [mutate, organizationSlug, setDialog, tAttendance],
  );

  const isOwn = useCallback(
    ({
      counterpartEmployeeId,
      employeeId: requestEmployeeId,
    }: Pick<AttendanceRequest, "counterpartEmployeeId" | "employeeId">) =>
      !canReviewOwn &&
      !!employeeId &&
      [counterpartEmployeeId, requestEmployeeId].includes(employeeId),
    [canReviewOwn, employeeId],
  );

  const isReviewable = useCallback(
    (
      request: Pick<
        AttendanceRequest,
        "counterpartEmployeeId" | "employeeId" | "status"
      >,
    ) =>
      (request.status === "pending" ||
        request.status === "cancellationPending") &&
      !isOwn(request),
    [isOwn],
  );

  const selectedRows = useMemo(
    () => getSelectedRows(rows, rowSelectionModel).filter(isReviewable),
    [isReviewable, rowSelectionModel, rows],
  );

  const handleBatchReview = useCallback(
    (status: "approved" | "rejected") =>
      setDialog({
        confirmText: tAttendance(status === "approved" ? "approve" : "reject"),
        content: (
          <BatchReviewDialog
            labels={Object.fromEntries(
              selectedRows.map((request) => [
                request.id,
                `${request.employeeName}${tCommon("middleDot")}${requestName(request)}${tCommon("middleDot")}${date(request.startsAt)}`,
              ]),
            )}
            method="PATCH"
            mutate={() => {
              setRowSelectionModel({ ids: new Set(), type: "include" });

              mutate();
            }}
            path={`${base}/review`}
            status={status}
          />
        ),
        formId: "attendance-batch-review-form",
        open: true,
        title: tAttendance(
          status === "approved" ? "approveSelected" : "rejectSelected",
          { count: selectedRows.length },
        ),
      }),
    [
      base,
      date,
      mutate,
      requestName,
      selectedRows,
      setDialog,
      tAttendance,
      tCommon,
    ],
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
      ...(canReview || canViewAuditLog
        ? [
            {
              disableColumnMenu: true,
              disableExport: true,
              field: "actions",
              filterable: false,
              headerName: tAttendance("actions"),
              renderCell: ({
                row,
              }: GridRenderCellParams<AttendanceRequest>) => (
                <StyledStack direction="row">
                  {canViewAuditLog && <AuditLogButton resourceId={row.id} />}
                  {canReview &&
                    (row.status === "pending" ||
                      row.status === "cancellationPending" ||
                      row.status === "counterpartPending") && (
                      <>
                        <Tooltip
                          title={
                            isOwn(row)
                              ? tAttendance("errors.cannotReviewSelf")
                              : row.status === "counterpartPending"
                                ? tAttendance("errors.swapCounterpartPending")
                                : reviewTitle(row, "approved")
                          }
                        >
                          <span>
                            <IconButton
                              color="success"
                              disabled={!isReviewable(row)}
                              onClick={() => handleReview(row, "approved")}
                              size="small"
                            >
                              <Check fontSize="small" />
                            </IconButton>
                          </span>
                        </Tooltip>
                        <Tooltip
                          title={
                            isOwn(row)
                              ? tAttendance("errors.cannotReviewSelf")
                              : reviewTitle(row, "rejected")
                          }
                        >
                          <span>
                            <IconButton
                              color="error"
                              disabled={isOwn(row)}
                              onClick={() => handleReview(row, "rejected")}
                              size="small"
                            >
                              <Close fontSize="small" />
                            </IconButton>
                          </span>
                        </Tooltip>
                      </>
                    )}
                  {canReview &&
                    row.employeeId !== employeeId &&
                    isUpcomingOvertime(row) &&
                    !isRevocationPending(row) && (
                      <Tooltip title={tAttendance("revokeOvertime")}>
                        <IconButton
                          color="error"
                          onClick={() => handleRevoke(row)}
                          size="small"
                        >
                          <EventBusy fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    )}
                </StyledStack>
              ),
              resizable: false,
              sortable: false,
            },
          ]
        : []),
      {
        field: "employeeName",
        filterOperators: stringFilterOperators,
        headerName: tAttendance("employee"),
      },
      {
        field: "employeeEmail",
        filterOperators: stringFilterOperators,
        headerName: tAttendance("account"),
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
        renderCell: ({ row }: GridRenderCellParams<AttendanceRequest>) => (
          <RequestStatusChips request={row} />
        ),
        type: "singleSelect",
        valueOptions: enumOptions.status,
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
      canReview,
      canViewAuditLog,
      date,
      dateFilterOperators,
      employeeId,
      enumFilterOperators,
      enumOptions.kind,
      enumOptions.status,
      format,
      handleReview,
      handleRevoke,
      isOwn,
      isReviewable,
      leaveTypeOptions,
      reviewTitle,
      stringFilterOperators,
      tAttendance,
    ],
  );

  return (
    <>
      {canReview && (
        <ToolbarStack direction="row">
          <Button
            color="error"
            disabled={!selectedRows.length}
            onClick={() => handleBatchReview("rejected")}
            size="small"
          >
            {tAttendance("rejectSelected", { count: selectedRows.length })}
          </Button>
          <Button
            disabled={!selectedRows.length}
            onClick={() => handleBatchReview("approved")}
            size="small"
            variant="contained"
          >
            {tAttendance("approveSelected", { count: selectedRows.length })}
          </Button>
        </ToolbarStack>
      )}
      <DataGrid
        {...DATA_GRID_PROPS}
        apiRef={apiRef}
        checkboxSelection={canReview}
        columns={columns}
        filterMode="server"
        filterModel={filterModel}
        isRowSelectable={({
          row: { counterpartEmployeeId, employeeId, status },
        }) => isReviewable({ counterpartEmployeeId, employeeId, status })}
        loading={loading || isValidating}
        onFilterModelChange={handleFilterModelChange}
        onPaginationModelChange={handlePaginationModelChange}
        onRowSelectionModelChange={setRowSelectionModel}
        onSortModelChange={handleSortModelChange}
        pageSizeOptions={getPageSizeOptions(paginationModel.pageSize)}
        paginationMode="server"
        paginationModel={paginationModel}
        rowCount={rowCount}
        rows={rows}
        rowSelectionModel={rowSelectionModel}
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

export default Reviews;
