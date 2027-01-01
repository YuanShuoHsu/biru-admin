"use client";

import type { Dayjs } from "dayjs";
import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useCallback, useMemo, useState } from "react";
import useSWR from "swr";

import MoveReservationDialog, {
  MOVE_RESERVATION_FORM_ID,
} from "./MoveReservationDialog";
import OverdueReservationsAlert from "./OverdueReservationsAlert";

import {
  storeToday,
  toStoreDate,
} from "@/app/[locale]/(app)/(dashboard)/reports/definitions";

import AuditLogButton from "@/components/AuditLogButton";
import DataGrid from "@/components/DataGrid";
import EmptyCell, { renderEmptyableCell } from "@/components/EmptyCell";
import ReservedTables from "@/components/ReservedTables";
import SpecialHoursAffectedAlert from "@/components/SpecialHoursAffectedAlert";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";
import {
  RESERVATION_STATUS_COLORS,
  RESERVATIONS_REFRESH_MS,
  SLIP_REFRESH_MS,
} from "@/constants/reservations";
import { STORE_TIMEZONE } from "@/constants/timezone";

import { useDepartReservation } from "@/hooks/useDepartReservation";
import { useReservationUpdates } from "@/hooks/useReservationUpdates";
import { useTablesLabel } from "@/hooks/useTablesLabel";
import { useUpdateQuery } from "@/hooks/useUpdateQuery";

import {
  Cancel,
  ChevronLeft,
  ChevronRight,
  EventSeat,
  Logout,
  PersonOff,
  Print,
  SwapHoriz,
  type SvgIconComponent,
  Undo,
} from "@mui/icons-material";
import {
  Alert,
  Button,
  Chip,
  DialogContentText,
  IconButton,
  Link,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";
import { useGridApiRef } from "@mui/x-data-grid";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import type { PickerChangeHandlerContext } from "@mui/x-date-pickers/models";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { Organization } from "@/types/organizations";
import type {
  AdminReservation,
  AdminReservationsResponse,
  ReservationStatus,
  ReservedTable,
} from "@/types/reservations";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";
import { getReservationsUrl, getReservedTablesUrl } from "@/utils/reservations";

const TRANSITION_ICONS: Record<ReservationStatus, SvgIconComponent> = {
  booked: Undo,
  cancelled: Cancel,
  noShow: PersonOff,
  seated: EventSeat,
};

const CellStack = styled(Stack)(({ theme }) => ({
  height: "100%",
  alignItems: "center",
  gap: theme.spacing(0.5),
}));

const ToolbarStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

interface ReservationsProps {
  canViewAuditLog: boolean;
  initialData: AdminReservationsResponse;
  organization: Organization;
}

const Reservations = ({
  canViewAuditLog,
  initialData,
  organization,
}: ReservationsProps) => {
  const organizationSlug = organization.slug;

  // 沒選日期時跟著今天走，平板整晚開著也會換到新的一天
  const [selectedDate, setSelectedDate] = useState(
    initialData.date === storeToday().format("YYYY-MM-DD")
      ? null
      : initialData.date,
  );
  const today = storeToday().format("YYYY-MM-DD");
  const date = selectedDate ?? today;

  const apiRef = useGridApiRef();

  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const refresh = useReservationUpdates(organization);

  const tablesLabel = useTablesLabel();

  const tCommon = useTranslations("common");
  const tReservations = useTranslations("reservations");

  const updateQuery = useUpdateQuery();

  const reservationsUrl = getReservationsUrl(organizationSlug);

  const { data: { reservations: rows } = initialData, isValidating } =
    useSWR<AdminReservationsResponse>(`${reservationsUrl}?date=${date}`, {
      fallbackData: date === initialData.date ? initialData : undefined,
      keepPreviousData: true,
      onSuccess: () => {
        setTimeout(() => apiRef.current?.autosizeColumns(autosizeOptions), 0);
      },
      refreshInterval: (latest) =>
        latest?.reservations.some(({ slipStatus }) => slipStatus === "pending")
          ? SLIP_REFRESH_MS
          : RESERVATIONS_REFRESH_MS,
    });

  const { data: tables } = useSWR<ReservedTable[]>(
    getReservedTablesUrl(organizationSlug),
    { refreshInterval: RESERVATIONS_REFRESH_MS },
  );

  const changeDate = (value: Dayjs) => {
    const picked = value.format("YYYY-MM-DD");
    const next = picked === today ? null : picked;

    setSelectedDate(next);
    updateQuery({ date: next ?? "" });
  };

  const handleDateChange = (
    value: Dayjs | null,
    { validationError }: PickerChangeHandlerContext<unknown>,
  ) => {
    if (value && !validationError) changeDate(value);
  };

  const formatTime = useCallback(
    (value: string) => format.dateTime(new Date(value), "time"),
    [format],
  );

  const handleDepart = useDepartReservation(organizationSlug, refresh);

  const nameOf = useCallback(
    ({ name }: AdminReservation) => name ?? tReservations("anonymous"),
    [tReservations],
  );

  const handleTransition = useCallback(
    (reservation: AdminReservation, status: ReservationStatus) => {
      const name = nameOf(reservation);

      setDialog({
        content: (
          <DialogContentText>
            {tReservations.rich(`actions.${status}.confirm`, {
              bold: (chunks) => <strong>{chunks}</strong>,
              name,
              tables: tablesLabel(reservation.tableNumbers),
              time: formatTime(reservation.startAt),
            })}
          </DialogContentText>
        ),
        onConfirm: async () => {
          try {
            await fetcher(
              `${reservationsUrl}/${reservation.id}/transitions/${status}`,
              { method: "PATCH" },
            );

            enqueueSnackbar(
              tReservations("actions.success", {
                name,
                status: tReservations(`status.${status}`),
              }),
              { variant: "success" },
            );
          } finally {
            await refresh();
          }
        },
        open: true,
        title: tReservations(`actions.${status}.title`),
      });
    },
    [
      formatTime,
      nameOf,
      refresh,
      reservationsUrl,
      setDialog,
      tablesLabel,
      tReservations,
    ],
  );

  const handleMove = useCallback(
    (reservation: AdminReservation) =>
      setDialog({
        content: (
          <MoveReservationDialog
            onMoved={refresh}
            organizationSlug={organizationSlug}
            reservation={reservation}
            reservations={
              [
                ...(apiRef.current?.getRowModels().values() ?? []),
              ] as AdminReservation[]
            }
          />
        ),
        formId: MOVE_RESERVATION_FORM_ID,
        open: true,
        title: tCommon("titleWithTarget", {
          target: [nameOf(reservation), formatTime(reservation.startAt)].join(
            tCommon("middleDot"),
          ),
          title: tReservations("actions.move.title"),
        }),
      }),
    [
      apiRef,
      formatTime,
      nameOf,
      organizationSlug,
      refresh,
      setDialog,
      tCommon,
      tReservations,
    ],
  );

  const handleReprint = useCallback(
    async ({ id }: AdminReservation) => {
      try {
        await fetcher(`${reservationsUrl}/${id}/slip`, { method: "POST" });

        enqueueSnackbar(tReservations("actions.reprint.success"), {
          variant: "success",
        });
      } catch (error) {
        enqueueSnackbar(getErrorMessage(error), { variant: "error" });
      } finally {
        await refresh();
      }
    },
    [refresh, reservationsUrl, tReservations],
  );

  const columns = useMemo<GridColDef[]>(
    () => [
      {
        disableColumnMenu: true,
        disableExport: true,
        field: "actions",
        filterable: false,
        headerName: tReservations("actions.label"),
        renderCell: ({ row }: GridRenderCellParams<AdminReservation>) => (
          <CellStack direction="row">
            {row.canDepart && (
              <Tooltip title={tReservations("actions.departed.title")}>
                <IconButton
                  color="primary"
                  onClick={() => handleDepart(row)}
                  size="small"
                >
                  <Logout fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
            {row.availableTransitions.map((status) => {
              const Icon = TRANSITION_ICONS[status];

              return (
                <Tooltip
                  key={status}
                  title={tReservations(`actions.${status}.title`)}
                >
                  <IconButton
                    color={
                      status === "cancelled"
                        ? "error"
                        : status === "seated"
                          ? "primary"
                          : undefined
                    }
                    onClick={() => handleTransition(row, status)}
                    size="small"
                  >
                    <Icon fontSize="small" />
                  </IconButton>
                </Tooltip>
              );
            })}
            {(row.status === "booked" || row.status === "seated") &&
              !row.departedAt &&
              new Date(row.endAt) > new Date() && (
                <Tooltip title={tReservations("actions.move.title")}>
                  <IconButton onClick={() => handleMove(row)} size="small">
                    <SwapHoriz fontSize="small" />
                  </IconButton>
                </Tooltip>
              )}
            {(row.slipStatus === "printed" || row.slipStatus === "unknown") &&
              new Date(row.endAt) > new Date() && (
                <Tooltip title={tReservations("actions.reprint.title")}>
                  <IconButton onClick={() => handleReprint(row)} size="small">
                    <Print fontSize="small" />
                  </IconButton>
                </Tooltip>
              )}
            {canViewAuditLog && <AuditLogButton resourceId={row.id} />}
          </CellStack>
        ),
        resizable: false,
        sortable: false,
      },
      {
        field: "startAt",
        headerName: tReservations("columns.time"),
        valueFormatter: (value: string) => formatTime(value),
      },
      {
        field: "name",
        headerName: tReservations("columns.name"),
        renderCell: renderEmptyableCell,
      },
      {
        field: "partySize",
        headerName: tReservations("columns.partySize"),
        type: "number",
      },
      {
        field: "tableNumbers",
        headerName: tReservations("columns.tables"),
        valueGetter: (value: AdminReservation["tableNumbers"]) =>
          tablesLabel(value),
      },
      {
        field: "status",
        headerName: tReservations("columns.status"),
        renderCell: ({
          row,
          value,
        }: GridRenderCellParams<AdminReservation, string>) => (
          <CellStack direction="row">
            <Chip
              color={
                row.departedAt
                  ? "default"
                  : RESERVATION_STATUS_COLORS[row.status]
              }
              label={value}
              size="small"
            />
            {row.keptAt && row.status === "booked" && (
              <Chip
                color="success"
                label={tReservations("flags.kept")}
                size="small"
                variant="outlined"
              />
            )}
            {row.overdue && (
              <Tooltip
                title={tReservations("flags.overdue.hint", {
                  time: formatTime(row.heldUntil),
                })}
              >
                <Chip
                  color="error"
                  label={tReservations("flags.overdue.label")}
                  size="small"
                  variant="outlined"
                />
              </Tooltip>
            )}
            {(row.slipStatus === "pending" || row.slipStatus === "unknown") && (
              <Tooltip
                title={tReservations(`flags.slip.${row.slipStatus}.hint`)}
              >
                <Chip
                  color="warning"
                  label={tReservations(`flags.slip.${row.slipStatus}.label`)}
                  size="small"
                  variant="outlined"
                />
              </Tooltip>
            )}
            {row.tableInUse && (
              <Tooltip title={tReservations("flags.tableInUse.hint")}>
                <Chip
                  color="error"
                  label={tReservations("flags.tableInUse.label")}
                  size="small"
                  variant="outlined"
                />
              </Tooltip>
            )}
            {row.closedBy && (
              <Tooltip
                title={tReservations(`flags.closedBy.${row.closedBy}.hint`)}
              >
                <Chip
                  color="error"
                  label={tReservations(`flags.closedBy.${row.closedBy}.label`)}
                  size="small"
                  variant="outlined"
                />
              </Tooltip>
            )}
          </CellStack>
        ),
        valueGetter: (
          value: ReservationStatus,
          { cancelReason, departedAt }: AdminReservation,
        ) =>
          cancelReason
            ? tReservations(`cancelReason.${cancelReason}`)
            : departedAt
              ? tReservations("departedAt", { time: formatTime(departedAt) })
              : tReservations(`status.${value}`),
      },
      {
        field: "phoneNumber",
        headerName: tReservations("columns.phoneNumber"),
        renderCell: ({
          value,
        }: GridRenderCellParams<
          AdminReservation,
          AdminReservation["phoneNumber"]
        >) =>
          value ? <Link href={`tel:${value}`}>{value}</Link> : <EmptyCell />,
      },
      {
        field: "note",
        headerName: tReservations("columns.note"),
        renderCell: renderEmptyableCell,
      },
    ],
    [
      canViewAuditLog,
      formatTime,
      handleDepart,
      handleMove,
      handleReprint,
      handleTransition,
      tablesLabel,
      tReservations,
    ],
  );

  const active = rows.filter(
    ({ status }) => status === "booked" || status === "seated",
  );

  return (
    <>
      <SpecialHoursAffectedAlert
        onProcessed={refresh}
        organizationSlug={organizationSlug}
      />
      <OverdueReservationsAlert
        date={date}
        onDateSelect={(day) => changeDate(toStoreDate(day))}
        organizationSlug={organizationSlug}
      />
      {tables?.length === 0 && (
        <Alert severity="warning">{tReservations("noTables")}</Alert>
      )}
      <ToolbarStack direction="row">
        <Tooltip title={tReservations("dayOffset.previous")}>
          <IconButton
            onClick={() => changeDate(toStoreDate(date).subtract(1, "day"))}
          >
            <ChevronLeft />
          </IconButton>
        </Tooltip>
        <DatePicker
          label={tReservations("date")}
          onChange={handleDateChange}
          slotProps={{ textField: { size: "small" } }}
          timezone={STORE_TIMEZONE}
          value={toStoreDate(date)}
        />
        <Tooltip title={tReservations("dayOffset.next")}>
          <IconButton
            onClick={() => changeDate(toStoreDate(date).add(1, "day"))}
          >
            <ChevronRight />
          </IconButton>
        </Tooltip>
        <Button
          disabled={date === today}
          onClick={() => changeDate(toStoreDate(today))}
          size="small"
          variant="outlined"
        >
          {tReservations("dayOffset.today")}
        </Button>
        <Typography color="textSecondary" variant="body2">
          {[
            format.dateTime(toStoreDate(date).toDate(), "weekdayLong"),
            tReservations("summary", {
              count: active.length,
              guests: active.reduce(
                (total, { partySize }) => total + partySize,
                0,
              ),
            }),
          ].join(tCommon("middleDot"))}
        </Typography>
      </ToolbarStack>
      <DataGrid
        {...DATA_GRID_PROPS}
        apiRef={apiRef}
        columns={columns}
        loading={isValidating}
        rows={rows}
        slotProps={{
          ...DATA_GRID_PROPS.slotProps,
          toolbar: { exportDateField: "startAt" },
        }}
      />
      {date === today && (
        <ReservedTables
          onDeparted={refresh}
          organizationSlug={organizationSlug}
        />
      )}
    </>
  );
};

export default Reservations;
