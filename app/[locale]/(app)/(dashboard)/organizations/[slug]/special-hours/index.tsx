"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useCallback, useMemo } from "react";
import useSWR, { useSWRConfig } from "swr";

import SpecialHoursDialog from "./SpecialHoursDialog";

import DataGrid from "@/components/DataGrid";
import SpecialHoursAffectedAlert from "@/components/SpecialHoursAffectedAlert";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";
import { PLATFORM_TIMEZONE } from "@/constants/timezone";

import { Delete, Edit, EventBusy } from "@mui/icons-material";
import {
  Button,
  DialogContentText,
  IconButton,
  Stack,
  Tooltip,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";
import { useGridApiRef } from "@mui/x-data-grid";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { SpecialHours } from "@/types/organizations";

import { fetcher } from "@/utils/fetcher";
import { formatOpeningHoursForDisplay } from "@/utils/openingHours";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

const ActionsStack = styled(Stack)(({ theme }) => ({
  height: "100%",
  alignItems: "center",
  gap: theme.spacing(0.5),
}));

const ToolbarStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(1),
}));

interface OrganizationsSlugSpecialHoursProps {
  closed: boolean;
  organizationSlug: string;
  rows: SpecialHours[];
}

const OrganizationsSlugSpecialHours = ({
  closed,
  organizationSlug,
  rows: initialRows,
}: OrganizationsSlugSpecialHoursProps) => {
  const apiRef = useGridApiRef();

  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const tCommon = useTranslations("common");
  const tSpecialHours = useTranslations("organizations.specialHours");

  const specialHoursUrl = `/api/organizations/${organizationSlug}/special-hours`;

  const { mutate: mutateKey } = useSWRConfig();

  const {
    data: rows = [],
    isValidating,
    mutate: mutateRows,
  } = useSWR<SpecialHours[]>(specialHoursUrl, {
    fallbackData: initialRows,
    onSuccess: () => {
      setTimeout(() => {
        apiRef.current?.autosizeColumns(autosizeOptions);
      }, 0);
    },
  });

  const mutate = useCallback(
    () => Promise.all([mutateRows(), mutateKey(`${specialHoursUrl}/affected`)]),
    [mutateKey, mutateRows, specialHoursUrl],
  );

  const formatPeriod = useCallback(
    ({
      validFrom,
      validThrough,
    }: Pick<SpecialHours, "validFrom" | "validThrough">) =>
      format.dateTimeRange(
        dayjs.tz(validFrom, PLATFORM_TIMEZONE).toDate(),
        dayjs.tz(validThrough, PLATFORM_TIMEZONE).toDate(),
        "date",
      ),
    [format],
  );

  const handleSpecialHoursDialog = useCallback(
    (specialHours?: SpecialHours) =>
      setDialog({
        content: (
          <SpecialHoursDialog
            mutate={mutateRows}
            organizationSlug={organizationSlug}
            specialHours={specialHours}
          />
        ),
        formId: "special-hours-form",
        open: true,
        title: tSpecialHours(
          specialHours ? "actions.update.title" : "actions.create.title",
        ),
      }),
    [mutateRows, organizationSlug, setDialog, tSpecialHours],
  );

  const handleRemove = useCallback(
    (specialHours: SpecialHours) => {
      const period = formatPeriod(specialHours);
      const hasPastDays =
        specialHours.validFrom <
        dayjs().tz(PLATFORM_TIMEZONE).format("YYYY-MM-DD");

      setDialog({
        content: (
          <>
            <DialogContentText>
              {tSpecialHours.rich("actions.remove.confirm", {
                bold: (chunks) => <strong>{chunks}</strong>,
                period,
              })}
            </DialogContentText>
            {hasPastDays && (
              <DialogContentText>
                {tSpecialHours("actions.remove.pastDays")}
              </DialogContentText>
            )}
          </>
        ),
        onConfirm: async () => {
          try {
            await fetcher(`${specialHoursUrl}/${specialHours.id}`, {
              method: "DELETE",
            });

            enqueueSnackbar(tSpecialHours("actions.remove.success"), {
              variant: "success",
            });
          } finally {
            await mutate();
          }
        },
        open: true,
        title: tSpecialHours("actions.remove.title"),
      });
    },
    [formatPeriod, mutate, setDialog, specialHoursUrl, tSpecialHours],
  );

  const columns = useMemo<GridColDef[]>(
    () => [
      {
        disableColumnMenu: true,
        disableExport: true,
        field: "actions",
        filterable: false,
        headerName: tSpecialHours("actions.label"),
        renderCell: ({ row }: GridRenderCellParams<SpecialHours>) => (
          <ActionsStack direction="row">
            <Tooltip title={tSpecialHours("actions.update.title")}>
              <span>
                <IconButton
                  aria-label={tSpecialHours("actions.update.title")}
                  disabled={closed}
                  onClick={() => handleSpecialHoursDialog(row)}
                  size="small"
                >
                  <Edit fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
            <Tooltip title={tSpecialHours("actions.remove.title")}>
              <span>
                <IconButton
                  aria-label={tSpecialHours("actions.remove.title")}
                  color="error"
                  disabled={closed}
                  onClick={() => handleRemove(row)}
                  size="small"
                >
                  <Delete fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
          </ActionsStack>
        ),
        resizable: false,
        sortable: false,
      },
      {
        field: "validFrom",
        headerName: tSpecialHours("period"),
        valueFormatter: (value: string, row: SpecialHours) =>
          formatPeriod({ validFrom: value, validThrough: row.validThrough }),
      },
      {
        field: "openingHours",
        headerName: tSpecialHours("openingHours.label"),
        valueGetter: (value: SpecialHours["openingHours"]) =>
          value === null
            ? tSpecialHours("closed.value")
            : formatOpeningHoursForDisplay(value, {
                formatDay: (day) => tCommon(`location.openingHours.${day}`),
                formatNextDayTime: (time) =>
                  tCommon("location.openingHours.nextDayTime", { time }),
                allDayLabel: tCommon("location.openingHours.allDay"),
                rangeSeparator: tCommon("location.openingHours.rangeSeparator"),
                delimiter: tCommon("delimiter"),
              }).join(tCommon("delimiter")),
      },
      {
        field: "note",
        headerName: tSpecialHours("note.label"),
      },
    ],
    [
      closed,
      formatPeriod,
      handleRemove,
      handleSpecialHoursDialog,
      tCommon,
      tSpecialHours,
    ],
  );

  return (
    <>
      <ToolbarStack direction="row">
        <Button
          disabled={closed}
          onClick={() => handleSpecialHoursDialog()}
          size="small"
          startIcon={<EventBusy />}
          variant="contained"
        >
          {tSpecialHours("actions.create.title")}
        </Button>
      </ToolbarStack>
      <SpecialHoursAffectedAlert organizationSlug={organizationSlug} />
      <DataGrid
        {...DATA_GRID_PROPS}
        apiRef={apiRef}
        columns={columns}
        loading={isValidating}
        onPaginationModelChange={() =>
          apiRef.current?.autosizeColumns(autosizeOptions)
        }
        rows={rows}
      />
    </>
  );
};

export default OrganizationsSlugSpecialHours;
