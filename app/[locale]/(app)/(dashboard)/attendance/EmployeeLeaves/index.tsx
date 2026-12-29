"use client";

import dayjs from "dayjs";
import { useFormatter, useTranslations } from "next-intl";
import { useCallback, useMemo } from "react";
import useSWR from "swr";

import RecordLinks from "../RecordLinks";

import DataGrid from "@/components/DataGrid";
import EmptyCell from "@/components/EmptyCell";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";
import { DEFAULT_PAGE_SIZE, getPageSizeOptions } from "@/constants/pagination";

import { useDataGridQueryState } from "@/hooks/useDataGridQueryState";
import {
  useDateFilterOperators,
  useDurationFilterOperators,
  useStringFilterOperators,
} from "@/hooks/useFilterOperators";

import { Link } from "@mui/material";
import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";
import { useGridApiRef } from "@mui/x-data-grid";

import type {
  AttendanceEmployeeLeave,
  AttendanceEmployeeLeaveFilterField,
  AttendanceEmployeeLeavePage,
  AttendanceEmployeeLeaveSortField,
} from "@/types/attendance";
import type { FilterOperator, SortDirection } from "@/types/dataGrid";
import type { Organization } from "@/types/organizations";

import {
  attendancePath,
  formatLeaveDuration,
  getStatutoryLeaveName,
} from "@/utils/attendance";
import { getDataGridSearchParams } from "@/utils/dataGrid";
import { fetcher } from "@/utils/fetcher";
import { getHref } from "@/utils/href";

interface EmployeeLeavesProps {
  detailPaths?: string[];
  filterField?: AttendanceEmployeeLeaveFilterField;
  filterOperator?: FilterOperator;
  filterValue?: string;
  loading?: boolean;
  organization?: Organization;
  page?: number;
  pageSize?: number;
  quickFilterValue?: string;
  rowCount?: number;
  rows?: AttendanceEmployeeLeave[];
  sortBy?: AttendanceEmployeeLeaveSortField;
  sortDirection?: SortDirection;
}

const EmployeeLeaves = ({
  detailPaths = [],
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
}: EmployeeLeavesProps) => {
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

  const dateFilterOperators = useDateFilterOperators();
  const durationFilterOperators = useDurationFilterOperators();
  const stringFilterOperators = useStringFilterOperators();

  const apiRef = useGridApiRef();

  const format = useFormatter();

  const tAttendance = useTranslations("attendance");

  const base = attendancePath(organizationSlug, "org", "employee-leaves");

  const {
    data: { data: rows, total: rowCount } = {
      data: initialRows,
      total: initialRowCount,
    },
    isValidating,
  } = useSWR(
    !loading && [base, paginationModel, filterModel, sortModel],
    () =>
      fetcher<AttendanceEmployeeLeavePage>(
        `${base}?${getDataGridSearchParams(paginationModel, filterModel, sortModel)}`,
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

  // endsAt 不含當下，減 1 毫秒才是最後能請的那一天
  const lastDay = useCallback(
    (endsAt: string) =>
      format.dateTime(
        dayjs(endsAt).subtract(1, "millisecond").toDate(),
        "date",
      ),
    [format],
  );

  const columns = useMemo<GridColDef[]>(() => {
    const durationColumn = (
      field: AttendanceEmployeeLeaveSortField,
      headerName: string,
    ): GridColDef => ({
      field,
      filterOperators: durationFilterOperators,
      headerName,
      renderCell: ({ value }) =>
        value === null ? (
          <EmptyCell />
        ) : (
          formatLeaveDuration(tAttendance, value, false)
        ),
      type: "number",
    });

    return [
      {
        field: "employeeName",
        filterOperators: stringFilterOperators,
        headerName: tAttendance("employee"),
        renderCell: ({
          row,
        }: GridRenderCellParams<AttendanceEmployeeLeave>) => (
          <Link
            href={getHref(`/attendance/settings/employees/${row.id}`, {
              organization: organizationSlug,
            })}
          >
            {row.employeeName}
          </Link>
        ),
      },
      durationColumn(
        "annualRemainingMinutes",
        tAttendance("employeeLeaves.annual"),
      ),
      {
        field: "annualEndsAt",
        filterOperators: dateFilterOperators,
        headerName: tAttendance("employeeLeaves.annualEndsAt"),
        renderCell: ({ value }) => (value ? lastDay(value) : <EmptyCell />),
      },
      durationColumn(
        "personalRemainingMinutes",
        tAttendance("employeeLeaves.personal"),
      ),
      durationColumn(
        "sickRemainingMinutes",
        tAttendance("employeeLeaves.sick"),
      ),
      {
        field: "others",
        filterable: false,
        headerName: tAttendance("employeeLeaves.others"),
        renderCell: ({
          row: { customBalances, leaveCases },
        }: GridRenderCellParams<AttendanceEmployeeLeave>) =>
          customBalances.length || leaveCases.length ? (
            format.list(
              [
                ...customBalances.map((balance) =>
                  tAttendance("employeeLeaves.balance", {
                    duration: formatLeaveDuration(
                      tAttendance,
                      balance.remainingMinutes,
                      false,
                    ),
                    name: getStatutoryLeaveName(tAttendance, {
                      name: balance.leaveTypeName,
                      statutoryKind: balance.leaveTypeStatutoryKind,
                    }),
                  }),
                ),
                ...leaveCases.map((leaveCase) =>
                  tAttendance("employeeLeaves.case", {
                    date: lastDay(leaveCase.endsAt),
                    duration: formatLeaveDuration(
                      tAttendance,
                      leaveCase.remainingMinutes,
                      leaveCase.calendarLeave,
                    ),
                    name: getStatutoryLeaveName(tAttendance, {
                      name: leaveCase.leaveTypeName,
                      statutoryKind: leaveCase.leaveTypeStatutoryKind,
                    }),
                  }),
                ),
              ],
              "enumeration",
            )
          ) : (
            <EmptyCell />
          ),
        sortable: false,
      },
      {
        field: "employeeEmail",
        filterOperators: stringFilterOperators,
        headerName: tAttendance("account"),
      },
    ];
  }, [
    dateFilterOperators,
    durationFilterOperators,
    format,
    lastDay,
    organizationSlug,
    stringFilterOperators,
    tAttendance,
  ]);

  return (
    <>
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
        slotProps={{
          ...DATA_GRID_PROPS.slotProps,
          toolbar: { disableExport: true },
        }}
        sortingMode="server"
        sortModel={sortModel}
      />
      {!!detailPaths.length && (
        <RecordLinks
          label={tAttendance("employeeLeaves.details")}
          paths={detailPaths}
        />
      )}
    </>
  );
};

export default EmployeeLeaves;
