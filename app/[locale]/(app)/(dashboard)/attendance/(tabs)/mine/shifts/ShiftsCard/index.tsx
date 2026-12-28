// https://mui.com/material-ui/react-menu/#basic-menu

"use client";

import { useFormatter, useTranslations } from "next-intl";
import { type MouseEvent, useState } from "react";

import { isShiftStarted } from "../definitions";

import { SHIFT_STATE_COLORS } from "@/constants/attendance";

import {
  Button,
  Card,
  CardContent,
  Chip,
  LinearProgress,
  List,
  ListItem,
  Menu,
  MenuItem,
  Stack,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import type { AttendanceShift } from "@/types/attendance";

import { formatClockedShift, formatScheduledShift } from "@/utils/attendance";

const ContentStack = styled(Stack)(({ theme }) => ({
  alignItems: "flex-start",
  gap: theme.spacing(1),
}));

const StyledList = styled(List)({
  width: "100%",
});

const ShiftListItem = styled(ListItem)(({ theme }) => ({
  alignItems: "flex-start",
  flexDirection: "column",
  gap: theme.spacing(1),
  [theme.breakpoints.up("sm")]: {
    alignItems: "center",
    flexDirection: "row",
  },
}));

const ShiftStack = styled(Stack)(({ theme }) => ({
  flex: 1,
  gap: theme.spacing(0.5),
}));

const ChipsStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  flexWrap: "wrap",
  gap: theme.spacing(0.5),
}));

const ActionsStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

const LoadingProgress = styled(LinearProgress)({
  width: "100%",
});

export type ShiftAction =
  | "correction"
  | "leave"
  | "overtime"
  | "release"
  | "swap"
  | "viewEvents";

const getStartedActions = (
  { originalEvents, state }: AttendanceShift,
  terminated: boolean,
): ShiftAction[] => [
  "correction",
  ...(terminated
    ? []
    : [
        "overtime" as const,
        ...(state === "scheduled" ? ["leave" as const] : []),
      ]),
  ...(originalEvents ? ["viewEvents" as const] : []),
];

const UPCOMING_ACTIONS: ShiftAction[] = [
  "leave",
  "swap",
  "release",
  "overtime",
];

interface ShiftsCardProps {
  empty: string;
  hasMore?: boolean;
  loading?: boolean;
  loadingMore?: boolean;
  onAction: (action: ShiftAction, shift: AttendanceShift) => void;
  onLoadMore: () => void;
  shifts: AttendanceShift[];
  terminated?: boolean;
  title: string;
}

const ShiftsCard = ({
  empty,
  hasMore = false,
  loading = false,
  loadingMore = false,
  onAction,
  onLoadMore,
  shifts,
  terminated = false,
  title,
}: ShiftsCardProps) => {
  const [menu, setMenu] = useState<{
    anchorEl: HTMLElement;
    shift: AttendanceShift;
  } | null>(null);
  const [open, setOpen] = useState(false);

  const format = useFormatter();

  const tAttendance = useTranslations("attendance");

  const handleOpen =
    (shift: AttendanceShift) => (event: MouseEvent<HTMLElement>) => {
      setMenu({ anchorEl: event.currentTarget, shift });
      setOpen(true);
    };

  const handleClose = () => setOpen(false);

  const handleSelect = (action: ShiftAction) => {
    handleClose();

    if (menu) onAction(action, menu.shift);
  };

  return (
    <Card variant="outlined">
      <CardContent>
        <ContentStack>
          <Typography variant="h6">{title}</Typography>
          {shifts.length ? (
            <StyledList aria-label={title} disablePadding>
              {shifts.map((shift, index) => {
                const started = isShiftStarted(shift);
                const buttonId = `shift-actions-${shift.id}`;

                return (
                  <ShiftListItem
                    disableGutters
                    divider={index < shifts.length - 1}
                    key={shift.id}
                  >
                    <ShiftStack>
                      <Typography>
                        {formatScheduledShift(format, shift)}
                      </Typography>
                      {shift.teamName && (
                        <Typography color="textSecondary" variant="body2">
                          {shift.teamName}
                        </Typography>
                      )}
                      {shift.clockInAt && (
                        <Typography color="textSecondary" variant="body2">
                          {tAttendance("mine.clocked", {
                            breakMinutes: format.number(
                              shift.breakSeconds / 60,
                              { maximumFractionDigits: 1 },
                            ),
                            hours: format.number(shift.workedSeconds / 3600, {
                              maximumFractionDigits: 2,
                            }),
                            period: formatClockedShift(format, shift),
                          })}
                        </Typography>
                      )}
                      <ChipsStack direction="row">
                        {started && (
                          <Chip
                            color={SHIFT_STATE_COLORS[shift.state]}
                            label={tAttendance(`state.options.${shift.state}`)}
                            size="small"
                          />
                        )}
                        {shift.dayKind !== "workday" && (
                          <Chip
                            label={tAttendance(
                              `dayKind.options.${shift.dayKind}`,
                            )}
                            size="small"
                            variant="outlined"
                          />
                        )}
                        {shift.late && (
                          <Chip
                            color="warning"
                            label={tAttendance("late")}
                            size="small"
                          />
                        )}
                        {shift.early && (
                          <Chip
                            color="error"
                            label={tAttendance("early")}
                            size="small"
                          />
                        )}
                        {shift.absent && (
                          <Chip
                            color="error"
                            label={tAttendance("absent")}
                            size="small"
                          />
                        )}
                        {shift.missingClockOut && (
                          <Chip
                            color="warning"
                            label={tAttendance("missingClockOut")}
                            size="small"
                          />
                        )}
                      </ChipsStack>
                    </ShiftStack>
                    <ActionsStack direction="row">
                      {started ? (
                        getStartedActions(shift, terminated).map((action) => (
                          <Button
                            key={action}
                            onClick={() => onAction(action, shift)}
                            size="small"
                          >
                            {tAttendance(`mine.actions.${action}`)}
                          </Button>
                        ))
                      ) : terminated ? null : (
                        <Button
                          aria-controls={
                            open && menu?.shift.id === shift.id
                              ? "shift-actions-menu"
                              : undefined
                          }
                          aria-expanded={
                            open && menu?.shift.id === shift.id
                              ? "true"
                              : undefined
                          }
                          aria-haspopup="true"
                          id={buttonId}
                          onClick={handleOpen(shift)}
                          size="small"
                          variant="outlined"
                        >
                          {tAttendance("mine.actions.menu")}
                        </Button>
                      )}
                    </ActionsStack>
                  </ShiftListItem>
                );
              })}
            </StyledList>
          ) : loading ? (
            <LoadingProgress />
          ) : (
            <Typography color="textSecondary">{empty}</Typography>
          )}
          {hasMore && (
            <Button loading={loadingMore} onClick={onLoadMore}>
              {tAttendance("mine.showMore")}
            </Button>
          )}
        </ContentStack>
      </CardContent>
      <Menu
        anchorEl={menu?.anchorEl}
        id="shift-actions-menu"
        onClose={handleClose}
        open={open}
        slotProps={{
          list: { "aria-labelledby": `shift-actions-${menu?.shift.id}` },
        }}
      >
        {UPCOMING_ACTIONS.map((action) => (
          <MenuItem key={action} onClick={() => handleSelect(action)}>
            {tAttendance(`mine.actions.${action}`)}
          </MenuItem>
        ))}
      </Menu>
    </Card>
  );
};

export default ShiftsCard;
