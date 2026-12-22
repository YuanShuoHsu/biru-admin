"use client";

import { useTranslations } from "next-intl";
import { useMemo } from "react";
import useSWR from "swr";

import DataGrid from "@/components/DataGrid";
import { renderEmptyableCell } from "@/components/EmptyCell";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";

import { useAvailabilityLabels } from "@/hooks/useAvailabilityLabels";

import { Alert } from "@mui/material";
import type { GridColDef } from "@mui/x-data-grid";
import { useGridApiRef } from "@mui/x-data-grid";

import type { AttendanceEmployeeAvailability } from "@/types/attendance";
import type { Organization } from "@/types/organizations";

import { attendancePath } from "@/utils/attendance";

interface EmployeeAvailabilityProps {
  loading?: boolean;
  organization?: Organization;
  rows?: AttendanceEmployeeAvailability[];
}

const EmployeeAvailability = ({
  loading = false,
  organization,
  rows: initialRows = [],
}: EmployeeAvailabilityProps) => {
  const organizationSlug = organization?.slug ?? "";

  const apiRef = useGridApiRef();

  const tAttendance = useTranslations("attendance");
  const tCommon = useTranslations("common");

  const { exceptionLabels, weeklyLabels } = useAvailabilityLabels();

  const { data: rows = [], isValidating } = useSWR<
    AttendanceEmployeeAvailability[]
  >(!loading && attendancePath(organizationSlug, "org", "availability"), {
    fallbackData: initialRows,
    onSuccess: () => {
      setTimeout(() => {
        apiRef.current?.autosizeColumns(autosizeOptions);
      }, 0);
    },
  });

  const columns = useMemo<GridColDef[]>(
    () => [
      { field: "employeeName", headerName: tAttendance("employee") },
      { field: "employeeEmail", headerName: tAttendance("account") },
      {
        field: "weekly",
        headerName: tAttendance("availability.weekly"),
        renderCell: renderEmptyableCell,
        valueGetter: (value: AttendanceEmployeeAvailability["weekly"]) =>
          weeklyLabels(value).join(tCommon("delimiter")),
      },
      {
        field: "exceptions",
        headerName: tAttendance("availability.exceptions"),
        renderCell: renderEmptyableCell,
        valueGetter: (value: AttendanceEmployeeAvailability["exceptions"]) =>
          exceptionLabels(value).join(tCommon("delimiter")),
      },
    ],
    [exceptionLabels, tAttendance, tCommon, weeklyLabels],
  );

  return (
    <>
      <Alert severity="info">{tAttendance("availability.storeHint")}</Alert>
      <DataGrid
        {...DATA_GRID_PROPS}
        apiRef={apiRef}
        columns={columns}
        getRowId={({ employeeId }) => employeeId}
        loading={loading || isValidating}
        onPaginationModelChange={() =>
          apiRef.current?.autosizeColumns(autosizeOptions)
        }
        rows={rows}
      />
    </>
  );
};

export default EmployeeAvailability;
