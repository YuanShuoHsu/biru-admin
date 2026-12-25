"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useFormatter, useTranslations } from "next-intl";
import { useCallback, useMemo } from "react";
import useSWR from "swr";

import PunchCard from "./PunchCard";
import ReleaseDialog from "./ReleaseDialog";
import StaffMealsCard from "./StaffMealsCard";
import SwapDialog from "./SwapDialog";
import CorrectionDialog from "../../../CorrectionDialog";
import EventsDialogContent from "../../../EventsDialogContent";
import OvertimeDialog from "../../../OvertimeDialog";
import LeaveDialog from "../requests/LeaveDialog";

import DataGrid from "@/components/DataGrid";
import { renderEmptyableCell } from "@/components/EmptyCell";

import { SHIFT_STATE_COLORS } from "@/constants/attendance";
import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";
import { DEFAULT_PAGE_SIZE, getPageSizeOptions } from "@/constants/pagination";
import { STORE_TIMEZONE } from "@/constants/timezone";

import { useDataGridQueryState } from "@/hooks/useDataGridQueryState";
import {
  useDateFilterOperators,
  useEnumFilterOperators,
  useStringFilterOperators,
} from "@/hooks/useFilterOperators";

import {
  EditNote,
  EventBusy,
  MoreTime,
  PunchClock,
  SwapHoriz,
  VolunteerActivism,
} from "@mui/icons-material";
import { Alert, Chip, IconButton, Stack, Tooltip } from "@mui/material";
import { styled } from "@mui/material/styles";
import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";
import { useGridApiRef } from "@mui/x-data-grid";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  AttendanceLeaveCase,
  AttendanceLeaveType,
  AttendanceShift,
  AttendanceShiftFilterField,
  AttendanceShiftPage,
  AttendanceShiftSortField,
} from "@/types/attendance";
import type { FilterOperator, SortDirection } from "@/types/dataGrid";
import type { Organization } from "@/types/organizations";

import {
  attendancePath,
  formatClockedShift,
  formatScheduledShift,
} from "@/utils/attendance";
import { getDataGridSearchParams } from "@/utils/dataGrid";
import { getAttendanceDayKindEnumOptions } from "@/utils/enumOptions";
import { fetcher } from "@/utils/fetcher";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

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

const isChangeable = ({ startsAt, state }: AttendanceShift) =>
  state === "scheduled" && dayjs(startsAt).isAfter(dayjs());

interface MineProps {
  enabled?: boolean;
  filterField?: AttendanceShiftFilterField;
  filterOperator?: FilterOperator;
  filterValue?: string;
  leaveCases?: AttendanceLeaveCase[];
  leaveTypes?: AttendanceLeaveType[];
  loading?: boolean;
  organization?: Organization;
  page?: number;
  pageSize?: number;
  punchableShifts?: AttendanceShift[];
  quickFilterValue?: string;
  rowCount?: number;
  rows?: AttendanceShift[];
  sortBy?: AttendanceShiftSortField;
  sortDirection?: SortDirection;
  terminated?: boolean;
}

const Mine = ({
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
  punchableShifts = [],
  quickFilterValue,
  rowCount: initialRowCount = 0,
  rows: initialRows = [],
  sortBy,
  sortDirection,
  terminated = false,
}: MineProps) => {
  const organizationSlug = organization?.slug ?? "";

  const {
    filterModel,
    handleFilterModelChange,
    handleFilterSortModelChange,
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
    () => getAttendanceDayKindEnumOptions(tAttendance),
    [tAttendance],
  );

  const resource = attendancePath(organizationSlug, "me", "shifts");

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
      fetcher<AttendanceShiftPage>(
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

  const today = dayjs().tz(STORE_TIMEZONE).format("YYYY-MM-DD");
  const [filterItem] = filterModel.items;
  const [sortItem] = sortModel;
  const isFromToday =
    filterItem?.field === "startsAt" &&
    filterItem.operator === "onOrAfter" &&
    filterItem.value === today &&
    sortItem?.field === "startsAt" &&
    sortItem.sort === "asc";

  const handleToggleFromToday = () =>
    handleFilterSortModelChange(
      {
        ...filterModel,
        items: isFromToday
          ? []
          : [{ field: "startsAt", operator: "onOrAfter", value: today }],
      },
      isFromToday ? [] : [{ field: "startsAt", sort: "asc" }],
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

  const handleCorrection = useCallback(
    (shift: AttendanceShift) =>
      setDialog({
        confirmText: tAttendance("save"),
        content: (
          <CorrectionDialog
            mutate={mutate}
            organizationSlug={organizationSlug}
            shift={shift}
          />
        ),
        formId: "attendance-correction-form",
        open: true,
        title: tAttendance("kind.options.correction"),
      }),
    [mutate, organizationSlug, setDialog, tAttendance],
  );

  const handleOvertime = useCallback(
    (shift: AttendanceShift) =>
      setDialog({
        confirmText: tAttendance("save"),
        content: (
          <OvertimeDialog
            mutate={mutate}
            organizationSlug={organizationSlug}
            shift={shift}
          />
        ),
        formId: "attendance-overtime-form",
        open: true,
        title: tAttendance("kind.options.overtime"),
      }),
    [mutate, organizationSlug, setDialog, tAttendance],
  );

  const handleLeave = useCallback(
    (shift: AttendanceShift) =>
      setDialog({
        confirmText: tAttendance("save"),
        content: (
          <LeaveDialog
            leaveCases={leaveCases}
            leaveTypes={leaveTypes}
            mutate={mutate}
            organizationSlug={organizationSlug}
            shift={shift}
          />
        ),
        formId: "attendance-leave-form",
        open: true,
        title: tAttendance("requests.actions.create"),
      }),
    [leaveCases, leaveTypes, mutate, organizationSlug, setDialog, tAttendance],
  );

  const handleSwap = useCallback(
    (shift: AttendanceShift) =>
      setDialog({
        confirmText: tAttendance("save"),
        content: (
          <SwapDialog
            mutate={mutate}
            organizationSlug={organizationSlug}
            shift={shift}
          />
        ),
        formId: "attendance-swap-form",
        open: true,
        title: tAttendance("kind.options.swap"),
      }),
    [mutate, organizationSlug, setDialog, tAttendance],
  );

  const handleRelease = useCallback(
    (shift: AttendanceShift) =>
      setDialog({
        confirmText: tAttendance("save"),
        content: (
          <ReleaseDialog
            mutate={mutate}
            organizationSlug={organizationSlug}
            shift={shift}
          />
        ),
        formId: "attendance-release-form",
        open: true,
        title: tAttendance("kind.options.release"),
      }),
    [mutate, organizationSlug, setDialog, tAttendance],
  );

  const hasCorrectedShift = useMemo(
    () => rows.some(({ originalEvents }) => originalEvents),
    [rows],
  );

  const hasScheduledShift = useMemo(
    () => rows.some(({ state }) => state === "scheduled"),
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
              <Tooltip title={tAttendance("mine.actions.viewEvents")}>
                <StyledIconButton
                  onClick={() => handleViewEvents(row)}
                  size="small"
                  visible={!!row.originalEvents}
                >
                  <PunchClock fontSize="small" />
                </StyledIconButton>
              </Tooltip>
            )}
            <Tooltip
              title={tAttendance(
                dayjs(row.startsAt).isAfter(dayjs())
                  ? "mine.correctionNotStarted"
                  : "kind.options.correction",
              )}
            >
              <span>
                <IconButton
                  disabled={dayjs(row.startsAt).isAfter(dayjs())}
                  onClick={() => handleCorrection(row)}
                  size="small"
                >
                  <EditNote fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
            {!terminated && (
              <Tooltip title={tAttendance("kind.options.overtime")}>
                <IconButton onClick={() => handleOvertime(row)} size="small">
                  <MoreTime fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
            {!terminated && hasScheduledShift && (
              <Tooltip title={tAttendance("requests.actions.create")}>
                <StyledIconButton
                  onClick={() => handleLeave(row)}
                  size="small"
                  visible={row.state === "scheduled"}
                >
                  <EventBusy fontSize="small" />
                </StyledIconButton>
              </Tooltip>
            )}
            {!terminated && hasScheduledShift && (
              <Tooltip title={tAttendance("kind.options.swap")}>
                <StyledIconButton
                  onClick={() => handleSwap(row)}
                  size="small"
                  visible={isChangeable(row)}
                >
                  <SwapHoriz fontSize="small" />
                </StyledIconButton>
              </Tooltip>
            )}
            {!terminated && hasScheduledShift && (
              <Tooltip title={tAttendance("kind.options.release")}>
                <StyledIconButton
                  onClick={() => handleRelease(row)}
                  size="small"
                  visible={isChangeable(row)}
                >
                  <VolunteerActivism fontSize="small" />
                </StyledIconButton>
              </Tooltip>
            )}
          </ActionsStack>
        ),
        resizable: false,
        sortable: false,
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
        valueFormatter: (value: AttendanceShift["state"]) =>
          tAttendance(`state.options.${value}`),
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
      dateFilterOperators,
      enumFilterOperators,
      enumOptions.dayKind,
      format,
      handleCorrection,
      handleLeave,
      handleOvertime,
      handleRelease,
      handleSwap,
      handleViewEvents,
      hasCorrectedShift,
      hasScheduledShift,
      stringFilterOperators,
      tAttendance,
      terminated,
    ],
  );

  return (
    <>
      {loading || enabled ? (
        <PunchCard
          loading={loading}
          onPunched={() => mutate()}
          organizationSlug={organizationSlug}
          shifts={punchableShifts}
        />
      ) : (
        <Alert severity="info">
          {tAttendance(
            terminated ? "mine.terminated" : "errors.employeeNotEnabled",
          )}
        </Alert>
      )}
      {enabled && <StaffMealsCard organizationSlug={organizationSlug} />}
      {(loading || enabled) && (
        <ToolbarStack direction="row">
          <Chip
            color={isFromToday ? "primary" : "default"}
            disabled={loading}
            label={tAttendance("mine.fromToday")}
            onClick={handleToggleFromToday}
            variant={isFromToday ? "filled" : "outlined"}
          />
        </ToolbarStack>
      )}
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

export default Mine;
