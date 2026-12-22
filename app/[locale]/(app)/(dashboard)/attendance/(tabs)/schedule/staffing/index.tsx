"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useFormatter, useTranslations } from "next-intl";
import { useMemo } from "react";

import DataGrid from "@/components/DataGrid";
import { renderEmptyableCell } from "@/components/EmptyCell";

import { DATA_GRID_PROPS } from "@/constants/dataGrid";
import { MAX_PAGE_SIZE } from "@/constants/pagination";
import { STORE_TIMEZONE } from "@/constants/timezone";

import { Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";
import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";

import type {
  AttendanceStaffingDay,
  AttendanceStaffingHour,
  StaffingDataSource,
} from "@/types/attendance";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

const DayStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
}));

const getShortage = (required: number, scheduled: number) =>
  Math.floor(required - scheduled);

const DAY_INITIAL_STATE = {
  pagination: { paginationModel: { pageSize: MAX_PAGE_SIZE } },
};

interface StaffingGridProps {
  hours?: AttendanceStaffingHour[];
  loading?: boolean;
}

const StaffingGrid = ({ hours = [], loading = false }: StaffingGridProps) => {
  const format = useFormatter();

  const tAttendance = useTranslations("attendance");

  const columns = useMemo<GridColDef[]>(() => {
    const sourceLabel = (source: StaffingDataSource | null) =>
      source && tAttendance(`staffing.source.${source}`);

    return [
      {
        field: "startsAt",
        headerName: tAttendance("staffing.hour"),
        valueFormatter: (value: string) =>
          [dayjs(value), dayjs(value).add(1, "hour")]
            .map((time) => format.dateTime(time.toDate(), "time"))
            .join("–"),
      },
      {
        field: "forecastOrders",
        headerName: tAttendance("staffing.forecastOrders"),
        type: "number",
        valueFormatter: (value: number | null) =>
          value === null
            ? tAttendance("staffing.insufficientData")
            : format.number(value),
      },
      {
        field: "requiredStaff",
        headerName: tAttendance("staffing.requiredStaff"),
        type: "number",
      },
      {
        field: "scheduledStaff",
        headerName: tAttendance("staffing.scheduledStaff"),
        renderCell: ({
          row: { requiredStaff, scheduledStaff },
        }: GridRenderCellParams<AttendanceStaffingHour>) => {
          const shortage = getShortage(requiredStaff, scheduledStaff);

          return shortage > 0 ? (
            <Typography color="error" component="span" variant="inherit">
              {tAttendance("staffing.shortage", {
                scheduled: scheduledStaff,
                shortage,
              })}
            </Typography>
          ) : undefined;
        },
        type: "number",
      },
      ...(hours[0]?.teams ?? []).map(
        ({ teamId, teamName }): GridColDef => ({
          field: teamId,
          headerName: teamName,
          renderCell: ({
            row: { teams },
          }: GridRenderCellParams<AttendanceStaffingHour>) => {
            const team = teams.find((team) => team.teamId === teamId);
            if (!team) return;

            const values = {
              required: team.staff,
              scheduled: team.scheduledStaff,
            };
            const shortage = getShortage(values.required, values.scheduled);

            return shortage > 0 ? (
              <Typography color="error" component="span" variant="inherit">
                {tAttendance("staffing.teamShortage", { ...values, shortage })}
              </Typography>
            ) : (
              tAttendance("staffing.teamStaff", values)
            );
          },
          type: "number",
        }),
      ),
      {
        field: "forecastSource",
        headerName: tAttendance("staffing.forecastSource"),
        renderCell: renderEmptyableCell,
        valueGetter: (
          value: StaffingDataSource,
          { forecastOrders }: AttendanceStaffingHour,
        ) => sourceLabel(forecastOrders === null ? null : value),
      },
      {
        field: "capacitySource",
        headerName: tAttendance("staffing.capacitySource"),
        valueGetter: sourceLabel,
      },
    ];
  }, [format, hours, tAttendance]);

  return (
    <DataGrid
      {...DATA_GRID_PROPS}
      {...(!loading && { initialState: DAY_INITIAL_STATE })}
      columns={columns}
      disableColumnFilter
      disableColumnMenu
      disableColumnSorting
      getRowId={({ startsAt }) => startsAt}
      hideFooter
      loading={loading}
      rows={hours}
      showToolbar={false}
    />
  );
};

interface StaffingForecastProps {
  days?: AttendanceStaffingDay[];
  loading?: boolean;
}

const StaffingForecast = ({
  days = [],
  loading = false,
}: StaffingForecastProps) => {
  const format = useFormatter();

  const tAttendance = useTranslations("attendance");

  if (loading) return <StaffingGrid loading />;

  return days.map(({ date, hours }) => (
    <DayStack key={date}>
      <Typography component="h3" variant="subtitle1">
        {format.dateTime(dayjs.tz(date, STORE_TIMEZONE).toDate(), "monthDay", {
          weekday: "short",
        })}
      </Typography>
      {hours.length ? (
        <StaffingGrid hours={hours} />
      ) : (
        <Typography color="textSecondary" variant="body2">
          {tAttendance("staffing.closed")}
        </Typography>
      )}
    </DayStack>
  ));
};

export default StaffingForecast;
