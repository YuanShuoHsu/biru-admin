"use client";

import dayjs from "dayjs";
import { useFormatter, useTranslations } from "next-intl";
import { useCallback, useMemo } from "react";
import useSWR from "swr";

import DataGrid from "@/components/DataGrid";
import EmptyCell from "@/components/EmptyCell";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";
import { DEFAULT_PAGE_SIZE, getPageSizeOptions } from "@/constants/pagination";

import { useCsvDownload } from "@/hooks/useCsvDownload";
import { useDataGridQueryState } from "@/hooks/useDataGridQueryState";
import {
  useDateFilterOperators,
  useDurationFilterOperators,
  useEnumFilterOperators,
  useStringFilterOperators,
} from "@/hooks/useFilterOperators";
import { useFormatMoney } from "@/hooks/useFormatMoney";
import { useMonthFormat } from "@/hooks/useMonthFormat";

import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";
import { useGridApiRef } from "@mui/x-data-grid";

import type {
  AttendanceAnnualLeaveNotice,
  AttendanceAnnualLeaveNoticeFilterField,
  AttendanceAnnualLeaveNoticePage,
  AttendanceAnnualLeaveNoticeSortField,
} from "@/types/attendance";
import type { FilterOperator, SortDirection } from "@/types/dataGrid";
import type { Organization } from "@/types/organizations";

import {
  attendancePath,
  formatLeaveDuration,
  fromCents,
} from "@/utils/attendance";
import {
  getDataGridFilterSortParams,
  getDataGridSearchParams,
} from "@/utils/dataGrid";
import { getAttendanceAnnualLeaveNoticeEnumOptions } from "@/utils/enumOptions";
import { fetcher } from "@/utils/fetcher";

interface AnnualLeaveNoticesProps {
  canViewAll?: boolean;
  filterField?: AttendanceAnnualLeaveNoticeFilterField;
  filterOperator?: FilterOperator;
  filterValue?: string;
  loading?: boolean;
  organization?: Organization;
  page?: number;
  pageSize?: number;
  quickFilterValue?: string;
  rowCount?: number;
  rows?: AttendanceAnnualLeaveNotice[];
  sortBy?: AttendanceAnnualLeaveNoticeSortField;
  sortDirection?: SortDirection;
}

const AnnualLeaveNotices = ({
  canViewAll = false,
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
}: AnnualLeaveNoticesProps) => {
  const currency = organization?.currency ?? "";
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
  const enumFilterOperators = useEnumFilterOperators();
  const stringFilterOperators = useStringFilterOperators();

  const apiRef = useGridApiRef();

  const format = useFormatter();

  const formatMoney = useFormatMoney();

  const monthFormat = useMonthFormat();

  const tAttendance = useTranslations("attendance");

  const enumOptions = useMemo(
    () => getAttendanceAnnualLeaveNoticeEnumOptions(tAttendance),
    [tAttendance],
  );

  const date = useCallback(
    (value: string) => format.dateTime(new Date(value), "dateTime"),
    [format],
  );

  const base = attendancePath(
    organizationSlug,
    canViewAll ? "org" : "me",
    "annual-leave-notices",
  );

  const { download, downloading } = useCsvDownload();

  const {
    data: { data: rows, total: rowCount } = {
      data: initialRows,
      total: initialRowCount,
    },
    isValidating,
  } = useSWR(
    !loading && [base, paginationModel, filterModel, sortModel],
    () =>
      fetcher<AttendanceAnnualLeaveNoticePage>(
        `${base}?${getDataGridSearchParams(paginationModel, filterModel, sortModel, enumOptions)}`,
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

  const columns = useMemo<GridColDef[]>(() => {
    const duration = (minutes: number) =>
      formatLeaveDuration(tAttendance, minutes, false);

    return [
      ...(canViewAll
        ? [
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
          ]
        : []),
      {
        field: "periodStart",
        filterOperators: dateFilterOperators,
        headerName: tAttendance("annualLeaveNotices.periodStart"),
        valueFormatter: (value: string) => date(value),
      },
      {
        field: "periodEnd",
        filterOperators: dateFilterOperators,
        headerName: tAttendance("annualLeaveNotices.periodEnd"),
        valueFormatter: (value: string) => date(value),
      },
      {
        field: "notifiedAt",
        filterOperators: dateFilterOperators,
        headerName: tAttendance("annualLeaveNotices.notifiedAt"),
        renderCell: ({
          value,
        }: GridRenderCellParams<AttendanceAnnualLeaveNotice, string | null>) =>
          value ? date(value) : <EmptyCell />,
      },
      {
        field: "grantedMinutes",
        filterOperators: durationFilterOperators,
        headerName: tAttendance("grantedMinutes"),
        type: "number",
        valueFormatter: duration,
      },
      {
        field: "carriedInMinutes",
        filterOperators: durationFilterOperators,
        headerName: tAttendance("annualLeaveNotices.carriedIn"),
        renderCell: ({
          value,
        }: GridRenderCellParams<AttendanceAnnualLeaveNotice, number>) =>
          value ? duration(value) : <EmptyCell />,
        type: "number",
      },
      {
        field: "usedMinutes",
        filterOperators: durationFilterOperators,
        headerName: tAttendance("usedMinutes"),
        type: "number",
        valueFormatter: duration,
      },
      {
        field: "leaves",
        filterable: false,
        headerName: tAttendance("annualLeaveNotices.dates"),
        renderCell: ({
          row: { leaves },
        }: GridRenderCellParams<AttendanceAnnualLeaveNotice>) =>
          leaves.length ? (
            format.list(
              leaves.map(({ endsAt, startsAt }) =>
                format.dateTimeRange(
                  new Date(startsAt),
                  new Date(endsAt),
                  "dateTime",
                ),
              ),
              "enumeration",
            )
          ) : (
            <EmptyCell />
          ),
        sortable: false,
      },
      {
        field: "unusedMinutes",
        filterOperators: durationFilterOperators,
        headerName: tAttendance("annualLeaveNotices.unused"),
        type: "number",
        valueFormatter: duration,
      },
      {
        field: "settlement",
        filterOperators: enumFilterOperators,
        headerName: tAttendance("annualLeaveNotices.settlement"),
        type: "singleSelect",
        valueFormatter: (value: AttendanceAnnualLeaveNotice["settlement"]) =>
          tAttendance(`annualLeaveNotices.settlements.${value}`),
        valueOptions: enumOptions.settlement,
      },
      {
        field: "payouts",
        filterable: false,
        headerName: tAttendance("annualLeaveNotices.payout"),
        renderCell: ({
          row: { payouts },
        }: GridRenderCellParams<AttendanceAnnualLeaveNotice>) =>
          payouts.length ? (
            format.list(
              payouts.map(({ amountCents, month }) =>
                tAttendance("annualLeaveNotices.payoutMonth", {
                  amount: formatMoney(fromCents(amountCents), currency, {
                    minimumFractionDigits: 2,
                  }),
                  month: dayjs(month).format(monthFormat),
                }),
              ),
              "enumeration",
            )
          ) : (
            <EmptyCell />
          ),
        sortable: false,
      },
    ];
  }, [
    canViewAll,
    currency,
    date,
    dateFilterOperators,
    durationFilterOperators,
    enumFilterOperators,
    enumOptions.settlement,
    format,
    formatMoney,
    monthFormat,
    stringFilterOperators,
    tAttendance,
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
      slotProps={{
        ...DATA_GRID_PROPS.slotProps,
        toolbar: {
          exportingCsv: downloading,
          onExportCsv:
            canViewAll && organization
              ? (fileName) =>
                  download(
                    `${base}/export.csv?${getDataGridFilterSortParams(filterModel, sortModel, enumOptions)}`,
                    fileName,
                  )
              : undefined,
        },
      }}
      sortingMode="server"
      sortModel={sortModel}
    />
  );
};

export default AnnualLeaveNotices;
