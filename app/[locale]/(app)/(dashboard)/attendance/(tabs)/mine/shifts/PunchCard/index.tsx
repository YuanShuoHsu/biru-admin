"use client";

import { useFormatter, useTranslations } from "next-intl";
import { closeSnackbar, enqueueSnackbar } from "notistack";
import { type ReactNode, useRef, useState } from "react";
import useSWR from "swr";

import HandoverNoteDialog, {
  HANDOVER_NOTE_FORM_ID,
} from "@/app/[locale]/(app)/(dashboard)/bulletin/(tabs)/HandoverNoteDialog";
import UnreadBulletin from "@/app/[locale]/(app)/(dashboard)/dashboard/UnreadBulletin";

import { SHIFT_STATE_COLORS } from "@/constants/attendance";

import { Login, Logout, Pause, PlayArrow } from "@mui/icons-material";
import {
  Button,
  Card,
  CardContent,
  Chip,
  LinearProgress,
  Stack,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  AttendanceEventAction,
  AttendanceShift,
} from "@/types/attendance";
import type { Handbook, MyAnnouncement } from "@/types/bulletin";

import { attendancePath, formatPeriod } from "@/utils/attendance";
import {
  getHandbookUrl,
  getMyAnnouncementsUrl,
  isUnread,
} from "@/utils/bulletin";
import { fetcher, settle } from "@/utils/fetcher";
import { getErrorMessage } from "@/utils/errors";

const ContentStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
}));

const ShiftStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1.5),
  [theme.breakpoints.up("sm")]: {
    alignItems: "center",
  },
}));

const ShiftTimeStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(1),
  flex: 1,
}));

const ActionsStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

const PUNCH_ICONS: Record<AttendanceEventAction, ReactNode> = {
  breakEnd: <PlayArrow />,
  breakStart: <Pause />,
  clockIn: <Login />,
  clockOut: <Logout />,
};

interface PunchCardProps {
  loading?: boolean;
  onPunched?: () => void;
  organizationSlug: string;
  shifts: AttendanceShift[];
}

const PunchCard = ({
  loading = false,
  onPunched,
  organizationSlug,
  shifts: initialShifts,
}: PunchCardProps) => {
  const [busy, setBusy] = useState<string | null>(null);

  // 同一班次同一動作重試必須沿用第一次的 key，否則後端會把重送當成第二次打卡
  const punchKeys = useRef(new Map<string, string>());

  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const tAttendance = useTranslations("attendance");
  const tBulletin = useTranslations("bulletin");

  const {
    data: shifts = initialShifts,
    error,
    isValidating,
    mutate,
  } = useSWR<AttendanceShift[]>(
    !loading && attendancePath(organizationSlug, "me", "shifts/punchable"),
    fetcher,
    { fallbackData: initialShifts },
  );

  const remindUnread = async () => {
    const [{ data: announcements = [] }, { data: handbook }] =
      await Promise.all([
        settle(
          fetcher<MyAnnouncement[]>(getMyAnnouncementsUrl(organizationSlug)),
        ),
        settle(fetcher<Handbook | null>(getHandbookUrl(organizationSlug))),
      ]);

    if (!announcements.some(isUnread) && !handbook?.needsRead) return;

    setDialog({
      cancelText: tBulletin("readers.close"),
      content: (
        <UnreadBulletin
          announcements={announcements}
          handbookNeedsRead={!!handbook?.needsRead}
          onNavigate={closeDialog}
          organizationSlug={organizationSlug}
        />
      ),
      open: true,
      showConfirm: false,
      title: tBulletin("announcements.clockInTitle"),
    });
  };

  const askHandover = () =>
    setDialog({
      cancelText: tBulletin("handovers.clockOut.skip"),
      confirmText: tBulletin("handovers.clockOut.save"),
      content: <HandoverNoteDialog organizationSlug={organizationSlug} />,
      formId: HANDOVER_NOTE_FORM_ID,
      open: true,
      title: tBulletin("handovers.clockOut.title"),
    });

  const handlePunch = async (
    shift: AttendanceShift,
    action: AttendanceEventAction,
  ) => {
    if (busy) return;

    const pending = `${shift.id}:${action}`;

    setBusy(pending);

    let position: GeolocationPosition;

    try {
      position = await new Promise<GeolocationPosition>((resolve, reject) => {
        if (!navigator.geolocation) reject(new Error("unsupported"));
        else
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            maximumAge: 0,
            timeout: 15000,
          });
      });
    } catch (error) {
      const code =
        error instanceof GeolocationPositionError ? error.code : undefined;

      if (code === GeolocationPositionError.TIMEOUT)
        enqueueSnackbar(tAttendance("mine.punch.locationTimeout"), {
          action: (key) => (
            <Button
              color="inherit"
              onClick={() => {
                closeSnackbar(key);
                void handlePunch(shift, action);
              }}
            >
              {tAttendance("mine.punch.retry")}
            </Button>
          ),
          variant: "error",
        });
      else
        enqueueSnackbar(
          tAttendance(
            code === GeolocationPositionError.PERMISSION_DENIED
              ? "mine.punch.locationDenied"
              : code === GeolocationPositionError.POSITION_UNAVAILABLE
                ? "mine.punch.locationUnavailable"
                : "locationError",
          ),
          { variant: "error" },
        );

      setBusy(null);

      return;
    }

    const idempotencyKey =
      punchKeys.current.get(pending) ?? crypto.randomUUID();

    punchKeys.current.set(pending, idempotencyKey);

    try {
      await fetcher(attendancePath(organizationSlug, "org", "punch"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shiftId: shift.id,
          action,
          idempotencyKey,
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          locatedAt: new Date(position.timestamp).toISOString(),
        }),
      });

      punchKeys.current.delete(pending);
      enqueueSnackbar(
        tAttendance("mine.punch.success", {
          action: tAttendance(`eventAction.options.${action}`),
        }),
        { variant: "success" },
      );
      mutate();
      onPunched?.();

      if (action === "clockIn") void remindUnread();
      if (action === "clockOut") askHandover();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), {
        variant: "error",
      });
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card variant="outlined">
      <CardContent>
        <ContentStack>
          <Typography variant="h6">
            {tAttendance("mine.punch.title")}
          </Typography>
          <Typography color="textSecondary" variant="body2">
            {tAttendance("locationHint")}
          </Typography>
          {shifts.length ? (
            shifts.map((shift) => (
              <ShiftStack direction={{ sm: "row" }} key={shift.id}>
                <ShiftTimeStack direction="row">
                  <Typography>
                    {formatPeriod(
                      format,
                      shift.startsAt,
                      shift.endsAt,
                      "compact",
                    )}
                  </Typography>
                  <Chip
                    color={SHIFT_STATE_COLORS[shift.state]}
                    label={tAttendance(`state.options.${shift.state}`)}
                    size="small"
                  />
                </ShiftTimeStack>
                <ActionsStack direction="row">
                  {shift.availableActions.map((action) => (
                    <Button
                      disabled={!!busy}
                      key={action}
                      loading={busy === `${shift.id}:${action}`}
                      onClick={() => void handlePunch(shift, action)}
                      startIcon={PUNCH_ICONS[action]}
                      variant="contained"
                    >
                      {tAttendance(`eventAction.options.${action}`)}
                    </Button>
                  ))}
                </ActionsStack>
              </ShiftStack>
            ))
          ) : loading ? (
            <LinearProgress />
          ) : error ? (
            <ShiftStack direction={{ sm: "row" }}>
              <ShiftTimeStack direction="row">
                <Typography color="error">{getErrorMessage(error)}</Typography>
              </ShiftTimeStack>
              <ActionsStack direction="row">
                <Button
                  loading={isValidating}
                  onClick={() => void mutate()}
                  variant="outlined"
                >
                  {tAttendance("mine.punch.retry")}
                </Button>
              </ActionsStack>
            </ShiftStack>
          ) : (
            <Typography color="textSecondary">
              {tAttendance("mine.punch.empty")}
            </Typography>
          )}
        </ContentStack>
      </CardContent>
    </Card>
  );
};

export default PunchCard;
