"use client";

import { useFormatter, useTranslations } from "next-intl";

import { useUpdateQuery } from "@/hooks/useUpdateQuery";

import { ChevronLeft, ChevronRight } from "@mui/icons-material";
import { Button, IconButton, Stack, Tooltip, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import {
  attendanceCalendarDate,
  attendanceCalendarRange,
  WEEK_DAYS,
} from "@/utils/attendance";

const ToolbarStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

interface WeekToolbarProps {
  date: string;
}

const WeekToolbar = ({ date }: WeekToolbarProps) => {
  const format = useFormatter();

  const tAttendance = useTranslations("attendance");

  const updateQuery = useUpdateQuery();

  const { from, to } = attendanceCalendarRange("week", date);

  const week = { days: WEEK_DAYS, view: "week" };

  return (
    <ToolbarStack direction="row">
      <Tooltip title={tAttendance("schedule.previousTimeSpan", week)}>
        <IconButton
          onClick={() =>
            updateQuery({
              date: from.subtract(WEEK_DAYS, "day").format("YYYY-MM-DD"),
            })
          }
          size="small"
        >
          <ChevronLeft />
        </IconButton>
      </Tooltip>
      <Button
        onClick={() => updateQuery({ date: attendanceCalendarDate() })}
        size="small"
      >
        {tAttendance("schedule.today")}
      </Button>
      <Tooltip title={tAttendance("schedule.nextTimeSpan", week)}>
        <IconButton
          onClick={() => updateQuery({ date: to.format("YYYY-MM-DD") })}
          size="small"
        >
          <ChevronRight />
        </IconButton>
      </Tooltip>
      <Typography component="h2" variant="subtitle1">
        {format.dateTimeRange(
          from.toDate(),
          to.subtract(1, "day").toDate(),
          "date",
        )}
      </Typography>
    </ToolbarStack>
  );
};

export default WeekToolbar;
