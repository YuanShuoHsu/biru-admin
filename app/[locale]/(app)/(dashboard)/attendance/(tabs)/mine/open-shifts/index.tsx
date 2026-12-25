"use client";

import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useCallback, useMemo } from "react";
import useSWR from "swr";

import DataGrid from "@/components/DataGrid";
import { renderEmptyableCell } from "@/components/EmptyCell";

import { DATA_GRID_PROPS } from "@/constants/dataGrid";

import { Alert, Button, Chip, DialogContentText } from "@mui/material";
import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { AttendanceClaimableShift } from "@/types/attendance";
import type { Organization } from "@/types/organizations";

import { attendancePath, formatScheduledShift } from "@/utils/attendance";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

interface MyOpenShiftsProps {
  openShifts?: AttendanceClaimableShift[];
  organization: Organization;
}

const MyOpenShifts = ({
  openShifts: initialOpenShifts,
  organization: { slug: organizationSlug },
}: MyOpenShiftsProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const tAttendance = useTranslations("attendance");

  const { data: openShifts, mutate } = useSWR<AttendanceClaimableShift[]>(
    initialOpenShifts && attendancePath(organizationSlug, "me", "open-shifts"),
    { fallbackData: initialOpenShifts },
  );

  const handleClaim = useCallback(
    (openShift: AttendanceClaimableShift) => {
      const period = formatScheduledShift(format, openShift);

      setDialog({
        content: (
          <DialogContentText>
            {tAttendance.rich("openShifts.claimConfirm", {
              bold: (chunks) => <strong>{chunks}</strong>,
              period,
            })}
          </DialogContentText>
        ),
        onConfirm: async () => {
          try {
            await fetcher(
              attendancePath(
                organizationSlug,
                "org",
                `open-shifts/${openShift.id}/claims`,
              ),
              { method: "POST" },
            );

            enqueueSnackbar(
              tAttendance("openShifts.claimSuccess", { period }),
              {
                variant: "success",
              },
            );
          } catch (error) {
            enqueueSnackbar(getErrorMessage(error), { variant: "error" });
          }

          mutate();
        },
        open: true,
        title: tAttendance("kind.options.claim"),
      });
    },
    [format, mutate, organizationSlug, setDialog, tAttendance],
  );

  const columns = useMemo<GridColDef[]>(
    () => [
      {
        disableColumnMenu: true,
        disableExport: true,
        field: "claimId",
        filterable: false,
        headerName: tAttendance("actions"),
        renderCell: ({
          row,
        }: GridRenderCellParams<AttendanceClaimableShift>) =>
          row.claimId ? (
            <Chip label={tAttendance("openShifts.claimed")} size="small" />
          ) : (
            <Button onClick={() => handleClaim(row)} size="small">
              {tAttendance("openShifts.claim")}
            </Button>
          ),
        resizable: false,
        sortable: false,
      },
      {
        field: "startsAt",
        filterable: false,
        headerName: tAttendance("scheduledTime"),
        valueFormatter: (_value, row: AttendanceClaimableShift) =>
          formatScheduledShift(format, row),
      },
      {
        field: "teamName",
        headerName: tAttendance("team"),
        renderCell: renderEmptyableCell,
      },
    ],
    [format, handleClaim, tAttendance],
  );

  if (!openShifts)
    return (
      <Alert severity="info">{tAttendance("errors.employeeNotEnabled")}</Alert>
    );

  return (
    <>
      <Alert severity="info">{tAttendance("openShifts.hint")}</Alert>
      <DataGrid
        {...DATA_GRID_PROPS}
        columns={columns}
        rows={openShifts}
        showToolbar={false}
      />
    </>
  );
};

export default MyOpenShifts;
