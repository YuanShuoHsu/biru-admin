"use client";

import dayjs from "dayjs";
import { useFormatter, useTranslations } from "next-intl";
import { useMemo } from "react";

import DataGrid from "@/components/DataGrid";
import { renderEmptyableCell } from "@/components/EmptyCell";

import { DATA_GRID_PROPS } from "@/constants/dataGrid";
import { MAX_PAGE_SIZE } from "@/constants/pagination";

import { Alert, Typography } from "@mui/material";
import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";

import type {
  AttendanceStaffingHour,
  StaffingDataSource,
} from "@/types/attendance";

import { getStaffShortage } from "@/utils/attendance";

const DAY_INITIAL_STATE = {
  pagination: { paginationModel: { pageSize: MAX_PAGE_SIZE } },
};

interface StaffingDialogProps {
  hours: AttendanceStaffingHour[];
}

const StaffingDialog = ({ hours }: StaffingDialogProps) => {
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
          const shortage = getStaffShortage(requiredStaff, scheduledStaff);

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
      ...hours[0].teams.map(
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
            const shortage = getStaffShortage(
              values.required,
              values.scheduled,
            );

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
    <>
      <Alert severity="info">{tAttendance("staffing.hint")}</Alert>
      <DataGrid
        {...DATA_GRID_PROPS}
        columns={columns}
        disableColumnFilter
        disableColumnMenu
        disableColumnSorting
        getRowId={({ startsAt }) => startsAt}
        hideFooter
        initialState={DAY_INITIAL_STATE}
        rows={hours}
        showToolbar={false}
      />
    </>
  );
};

export default StaffingDialog;
