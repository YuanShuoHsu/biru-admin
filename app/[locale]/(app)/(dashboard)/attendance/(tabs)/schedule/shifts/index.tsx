"use client";

import dayjs from "dayjs";
import { useFormatter, useTranslations } from "next-intl";
import { useCallback, useMemo, useState } from "react";
import useSWR, { mutate as mutateCache } from "swr";

import ShiftDialog from "../../../ShiftDialog";
import BatchReviewDialog from "../../../BatchReviewDialog";
import CancelShiftsDialog from "../../../CancelShiftsDialog";
import EventsDialogContent from "../../../EventsDialogContent";
import ReviewDialog from "../reviews/ReviewDialog";

import AuditLogButton from "@/components/AuditLogButton";
import DataGrid from "@/components/DataGrid";
import { renderEmptyableCell } from "@/components/EmptyCell";

import { SHIFT_STATE_COLORS } from "@/constants/attendance";
import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";
import { DEFAULT_PAGE_SIZE, getPageSizeOptions } from "@/constants/pagination";

import { attendanceReviewCountsKey } from "@/hooks/useAttendanceReviewCounts";
import { useCancelShift } from "@/hooks/useCancelShift";
import { useCsvDownload } from "@/hooks/useCsvDownload";
import { useDataGridQueryState } from "@/hooks/useDataGridQueryState";
import {
  useDateFilterOperators,
  useEnumFilterOperators,
  useStringFilterOperators,
} from "@/hooks/useFilterOperators";
import { useUpdateQuery } from "@/hooks/useUpdateQuery";

import { Add, Cancel, Check, Close, PunchClock } from "@mui/icons-material";
import { Button, Chip, IconButton, Stack, Tooltip } from "@mui/material";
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
  AttendanceShift,
  AttendanceShiftFilterField,
  AttendanceShiftPage,
  AttendanceShiftSortField,
  AttendanceShiftType,
  AttendanceTeam,
} from "@/types/attendance";
import type { FilterOperator, SortDirection } from "@/types/dataGrid";
import type { Organization } from "@/types/organizations";

import {
  type AttendanceShiftFilter,
  attendancePath,
  formatClockedShift,
  formatScheduledShift,
} from "@/utils/attendance";
import {
  getDataGridFilterSortParams,
  getDataGridSearchParams,
  getSelectedRows,
} from "@/utils/dataGrid";
import { getAttendanceDayKindEnumOptions } from "@/utils/enumOptions";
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

const ChipsStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(0.5),
  height: "100%",
}));

const ToolbarStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  flexWrap: "wrap",
  gap: theme.spacing(2),
}));

interface ShiftsProps {
  canCancel?: boolean;
  canCreate?: boolean;
  canReviewExtraWork?: boolean;
  canReviewOwn?: boolean;
  canViewAuditLog?: boolean;
  employeeId?: string;
  employees?: AttendanceEmployeeSummary[];
  filterField?: AttendanceShiftFilterField;
  filterOperator?: FilterOperator;
  filterValue?: string;
  loading?: boolean;
  organization?: Organization;
  page?: number;
  pageSize?: number;
  quickFilterValue?: string;
  rowCount?: number;
  rows?: AttendanceShift[];
  shiftTypes?: AttendanceShiftType[];
  sortBy?: AttendanceShiftSortField;
  sortDirection?: SortDirection;
  teams?: AttendanceTeam[];
  shiftFilter?: AttendanceShiftFilter;
}

const Shifts = ({
  canCancel = false,
  canCreate = false,
  canReviewExtraWork = false,
  canReviewOwn = false,
  canViewAuditLog = false,
  employeeId,
  employees = [],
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
  shiftTypes = [],
  sortBy,
  sortDirection,
  teams = [],
  shiftFilter: initialShiftFilter,
}: ShiftsProps) => {
  const openingHours = organization?.openingHours ?? "";
  const organizationSlug = organization?.slug ?? "";

  const {
    filterModel,
    handleFilterModelChange,
    handlePaginationModelChange,
    handleSortModelChange,
    paginationModel,
    setPaginationModel,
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

  const [shiftFilter, setShiftFilter] = useState(initialShiftFilter);

  const [rowSelectionModel, setRowSelectionModel] =
    useState<GridRowSelectionModel>({ ids: new Set(), type: "include" });

  const { setDialog } = useDialogStore((state) => state);

  const dateFilterOperators = useDateFilterOperators();
  const enumFilterOperators = useEnumFilterOperators();
  const stringFilterOperators = useStringFilterOperators();

  const format = useFormatter();

  const apiRef = useGridApiRef();

  const tAttendance = useTranslations("attendance");
  const tCommon = useTranslations("common");

  const updateQuery = useUpdateQuery();

  const enumOptions = useMemo(
    () => getAttendanceDayKindEnumOptions(tAttendance),
    [tAttendance],
  );

  const base = attendancePath(organizationSlug, "org", "shifts");

  const { download, downloading } = useCsvDownload();

  const {
    data: { data: rows, total: rowCount } = {
      data: initialRows,
      total: initialRowCount,
    },
    isValidating,
    mutate,
  } = useSWR(
    !loading && [base, paginationModel, filterModel, sortModel, shiftFilter],
    () => {
      const params = getDataGridSearchParams(
        paginationModel,
        filterModel,
        sortModel,
        enumOptions,
      );

      if (shiftFilter) params.set(shiftFilter, "true");

      return fetcher<AttendanceShiftPage>(`${base}?${params}`);
    },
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

  const handleToggleShiftFilter = useCallback(
    (filter: AttendanceShiftFilter) => {
      const next = shiftFilter === filter ? undefined : filter;

      setShiftFilter(next);
      setPaginationModel((previous) => ({ ...previous, page: 0 }));

      updateQuery({
        incompleteAttendance: next === "incompleteAttendance" ? "true" : "",
        page: "1",
        unreviewedOvertime: next === "unreviewedOvertime" ? "true" : "",
      });
    },
    [setPaginationModel, shiftFilter, updateQuery],
  );

  const handleCreateShift = useCallback(
    () =>
      setDialog({
        confirmText: tAttendance("save"),
        content: (
          <ShiftDialog
            employees={employees}
            mutate={mutate}
            openingHours={openingHours}
            organizationSlug={organizationSlug}
            recentShifts={rows}
            shiftTypes={shiftTypes}
            teams={teams}
          />
        ),
        formId: "attendance-shift-form",
        open: true,
        title: tAttendance("shifts.actions.create"),
      }),
    [
      employees,
      mutate,
      openingHours,
      organizationSlug,
      rows,
      setDialog,
      shiftTypes,
      tAttendance,
      teams,
    ],
  );

  const handleViewEvents = useCallback(
    (shift: AttendanceShift) =>
      setDialog({
        content: <EventsDialogContent shift={shift} />,
        open: true,
        showConfirm: false,
        title: tAttendance("events"),
      }),
    [setDialog, tAttendance],
  );

  const handleCancelShift = useCancelShift(organizationSlug, mutate);

  const handleReviewExtraWork = useCallback(
    (shift: AttendanceShift, status: "approved" | "rejected") =>
      setDialog({
        confirmText: tAttendance("save"),
        content: (
          <ReviewDialog
            extraWork={{ shift, ...shift.unreviewedOvertime[0] }}
            mutate={mutate}
            organizationSlug={organizationSlug}
            status={status}
          />
        ),
        formId: "attendance-review-form",
        open: true,
        title: tAttendance(
          status === "approved"
            ? "shifts.actions.approveExtraWork"
            : "shifts.actions.rejectExtraWork",
        ),
      }),
    [mutate, organizationSlug, setDialog, tAttendance],
  );

  const hasExtraWork = useMemo(
    () => rows.some(({ unreviewedOvertime }) => unreviewedOvertime.length),
    [rows],
  );

  const isReviewable = useCallback(
    ({
      employeeId: shiftEmployeeId,
      unreviewedOvertime,
    }: Pick<AttendanceShift, "employeeId" | "unreviewedOvertime">) =>
      unreviewedOvertime.length > 0 &&
      (canReviewOwn || shiftEmployeeId !== employeeId),
    [canReviewOwn, employeeId],
  );

  const isCancellable = useCallback(
    ({ startsAt, state }: Pick<AttendanceShift, "startsAt" | "state">) =>
      canCancel && state === "scheduled" && dayjs(startsAt).isAfter(dayjs()),
    [canCancel],
  );

  const selectedRows = useMemo(
    () =>
      canReviewExtraWork
        ? getSelectedRows(rows, rowSelectionModel).filter(isReviewable)
        : [],
    [canReviewExtraWork, isReviewable, rowSelectionModel, rows],
  );

  const cancellableRows = useMemo(
    () => getSelectedRows(rows, rowSelectionModel).filter(isCancellable),
    [isCancellable, rowSelectionModel, rows],
  );

  const getShiftLabels = useCallback(
    (shifts: AttendanceShift[]) =>
      Object.fromEntries(
        shifts.map((shift) => [
          shift.id,
          `${shift.employeeName}${tCommon("middleDot")}${formatScheduledShift(format, shift)}`,
        ]),
      ),
    [format, tCommon],
  );

  const handleBatchMutate = useCallback(() => {
    setRowSelectionModel({ ids: new Set(), type: "include" });

    mutate();
  }, [mutate]);

  const handleCancelShifts = useCallback(
    () =>
      setDialog({
        confirmText: tAttendance("cancelShift"),
        content: (
          <CancelShiftsDialog
            labels={getShiftLabels(cancellableRows)}
            mutate={handleBatchMutate}
            organizationSlug={organizationSlug}
          />
        ),
        formId: "attendance-cancel-shifts-form",
        open: true,
        title: tAttendance("shifts.actions.cancelSelected", {
          count: cancellableRows.length,
        }),
      }),
    [
      cancellableRows,
      getShiftLabels,
      handleBatchMutate,
      organizationSlug,
      setDialog,
      tAttendance,
    ],
  );

  const handleBatchReviewExtraWork = useCallback(
    (status: "approved" | "rejected") =>
      setDialog({
        confirmText: tAttendance("save"),
        content: (
          <BatchReviewDialog
            labels={getShiftLabels(selectedRows)}
            method="POST"
            mutate={handleBatchMutate}
            path={`${base}/extra-work-reviews`}
            status={status}
          />
        ),
        formId: "attendance-batch-review-form",
        open: true,
        title: tAttendance(
          status === "approved"
            ? "shifts.actions.approveSelectedExtraWork"
            : "shifts.actions.rejectSelectedExtraWork",
          { count: selectedRows.length },
        ),
      }),
    [
      base,
      getShiftLabels,
      handleBatchMutate,
      selectedRows,
      setDialog,
      tAttendance,
    ],
  );

  const hasCorrectedShift = useMemo(
    () => rows.some(({ originalEvents }) => originalEvents),
    [rows],
  );

  const columns = useMemo<GridColDef[]>(
    () => [
      {
        disableColumnMenu: true,
        disableExport: true,
        field: "actions",
        filterable: false,
        headerName: tAttendance("actions"),
        renderCell: ({ row }: GridRenderCellParams<AttendanceShift>) => (
          <ActionsStack direction="row">
            {hasCorrectedShift && (
              <Tooltip title={tAttendance("shifts.actions.viewEvents")}>
                <StyledIconButton
                  onClick={() => handleViewEvents(row)}
                  size="small"
                  visible={!!row.originalEvents}
                >
                  <PunchClock fontSize="small" />
                </StyledIconButton>
              </Tooltip>
            )}
            {canReviewExtraWork &&
              hasExtraWork &&
              (["approved", "rejected"] as const).map((status) => (
                <Tooltip
                  key={status}
                  title={
                    row.unreviewedOvertime.length === 0
                      ? ""
                      : !canReviewOwn && row.employeeId === employeeId
                        ? tAttendance("errors.cannotReviewSelf")
                        : tAttendance(
                            status === "approved"
                              ? "shifts.actions.approveExtraWork"
                              : "shifts.actions.rejectExtraWork",
                          )
                  }
                >
                  <span>
                    <StyledIconButton
                      color={status === "approved" ? "success" : "error"}
                      disabled={!canReviewOwn && row.employeeId === employeeId}
                      onClick={() => handleReviewExtraWork(row, status)}
                      size="small"
                      visible={row.unreviewedOvertime.length > 0}
                    >
                      {status === "approved" ? (
                        <Check fontSize="small" />
                      ) : (
                        <Close fontSize="small" />
                      )}
                    </StyledIconButton>
                  </span>
                </Tooltip>
              ))}
            {canViewAuditLog && <AuditLogButton resourceId={row.id} />}
            {canCancel && (
              <Tooltip title={tAttendance("cancelShift")}>
                <StyledIconButton
                  color="error"
                  onClick={() => handleCancelShift(row)}
                  size="small"
                  visible={row.state === "scheduled"}
                >
                  <Cancel fontSize="small" />
                </StyledIconButton>
              </Tooltip>
            )}
          </ActionsStack>
        ),
        resizable: false,
        sortable: false,
      },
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
        field: "teamName",
        filterOperators: stringFilterOperators,
        headerName: tAttendance("team"),
        renderCell: renderEmptyableCell,
      },
      {
        field: "startsAt",
        filterOperators: dateFilterOperators,
        headerName: tAttendance("scheduledTime"),
        valueFormatter: (_value, row: AttendanceShift) =>
          formatScheduledShift(format, row),
      },
      {
        field: "clockInAt",
        filterOperators: dateFilterOperators,
        headerName: tAttendance("clockedTime"),
        renderCell: renderEmptyableCell,
        valueFormatter: (_value, row: AttendanceShift) =>
          formatClockedShift(format, row),
      },
      {
        field: "dayKind",
        filterOperators: enumFilterOperators,
        headerName: tAttendance("dayKind.label"),
        type: "singleSelect",
        valueOptions: enumOptions.dayKind,
      },
      {
        field: "state",
        filterable: false,
        headerName: tAttendance("state.label"),
        renderCell: ({ row }: GridRenderCellParams<AttendanceShift>) => (
          <ChipsStack direction="row">
            <Chip
              color={SHIFT_STATE_COLORS[row.state]}
              label={tAttendance(`state.options.${row.state}`)}
              size="small"
            />
            {row.late && (
              <Chip color="warning" label={tAttendance("late")} size="small" />
            )}
            {row.early && (
              <Chip color="error" label={tAttendance("early")} size="small" />
            )}
            {row.absent && (
              <Chip color="error" label={tAttendance("absent")} size="small" />
            )}
            {row.missingClockOut && (
              <Chip
                color="warning"
                label={tAttendance("missingClockOut")}
                size="small"
              />
            )}
          </ChipsStack>
        ),
      },
      {
        field: "workedSeconds",
        filterable: false,
        headerName: tAttendance("worked"),
        sortable: false,
        type: "number",
        valueFormatter: (value: number) =>
          format.number(value / 3600, { maximumFractionDigits: 2 }),
      },
      {
        field: "breakSeconds",
        filterable: false,
        headerName: tAttendance("breaks"),
        sortable: false,
        type: "number",
        valueFormatter: (value: number) =>
          format.number(value / 60, { maximumFractionDigits: 1 }),
      },
    ],
    [
      canCancel,
      canReviewOwn,
      canViewAuditLog,
      dateFilterOperators,
      employeeId,
      enumFilterOperators,
      enumOptions.dayKind,
      format,
      canReviewExtraWork,
      handleCancelShift,
      handleReviewExtraWork,
      handleViewEvents,
      hasCorrectedShift,
      hasExtraWork,
      stringFilterOperators,
      tAttendance,
    ],
  );

  return (
    <>
      <ToolbarStack direction="row">
        <Chip
          color={shiftFilter === "incompleteAttendance" ? "primary" : "default"}
          disabled={loading}
          label={tAttendance("shifts.incompleteAttendance")}
          onClick={() => handleToggleShiftFilter("incompleteAttendance")}
          variant={
            shiftFilter === "incompleteAttendance" ? "filled" : "outlined"
          }
        />
        {canReviewExtraWork && (
          <Chip
            color={shiftFilter === "unreviewedOvertime" ? "primary" : "default"}
            label={tAttendance("shifts.unreviewedOvertime")}
            onClick={() => handleToggleShiftFilter("unreviewedOvertime")}
            variant={
              shiftFilter === "unreviewedOvertime" ? "filled" : "outlined"
            }
          />
        )}
        {canReviewExtraWork && hasExtraWork && (
          <>
            <Button
              color="error"
              disabled={!selectedRows.length}
              onClick={() => handleBatchReviewExtraWork("rejected")}
              size="small"
            >
              {tAttendance("shifts.actions.rejectSelectedExtraWork", {
                count: selectedRows.length,
              })}
            </Button>
            <Button
              disabled={!selectedRows.length}
              onClick={() => handleBatchReviewExtraWork("approved")}
              size="small"
            >
              {tAttendance("shifts.actions.approveSelectedExtraWork", {
                count: selectedRows.length,
              })}
            </Button>
          </>
        )}
        {canCancel && (
          <Button
            color="error"
            disabled={!cancellableRows.length}
            onClick={handleCancelShifts}
            size="small"
          >
            {tAttendance("shifts.actions.cancelSelected", {
              count: cancellableRows.length,
            })}
          </Button>
        )}
        {canCreate && (
          <Button
            onClick={handleCreateShift}
            size="small"
            startIcon={<Add />}
            variant="contained"
          >
            {tAttendance("shifts.actions.create")}
          </Button>
        )}
      </ToolbarStack>
      <DataGrid
        {...DATA_GRID_PROPS}
        apiRef={apiRef}
        checkboxSelection={canCancel || (canReviewExtraWork && hasExtraWork)}
        columns={columns}
        filterMode="server"
        filterModel={filterModel}
        isRowSelectable={({
          row: { employeeId, startsAt, state, unreviewedOvertime },
        }) =>
          isCancellable({ startsAt, state }) ||
          (canReviewExtraWork &&
            isReviewable({ employeeId, unreviewedOvertime }))
        }
        loading={loading || isValidating}
        onFilterModelChange={handleFilterModelChange}
        onPaginationModelChange={handlePaginationModelChange}
        onRowSelectionModelChange={setRowSelectionModel}
        onSortModelChange={handleSortModelChange}
        rowSelectionModel={rowSelectionModel}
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
            disableExport: !!shiftFilter,
            exportDateField: "startsAt",
            exportingCsv: downloading,
            onExportCsv:
              organization && !shiftFilter
                ? (fileName) =>
                    download(
                      `${base}/export.csv?${getDataGridFilterSortParams(filterModel, sortModel, enumOptions)}`,
                      fileName,
                    )
                : undefined,
          },
        }}
      />
    </>
  );
};

export default Shifts;
