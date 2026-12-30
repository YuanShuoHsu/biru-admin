"use client";

import { useFormatter, useTranslations } from "next-intl";

import ChartCard from "../ChartCard";

import { useRoutes } from "@/hooks/useRoutes";

import { Grid, List, ListItem, ListItemText, Typography } from "@mui/material";

import type { AttendanceShift } from "@/types/attendance";

import { formatScheduledShift } from "@/utils/attendance";

interface TodayShiftsProps {
  shifts: AttendanceShift[];
}

const TodayShifts = ({ shifts }: TodayShiftsProps) => {
  const format = useFormatter();

  const tDashboard = useTranslations("dashboard");

  const navItem = useRoutes();

  return (
    <Grid container spacing={2}>
      <Grid size={{ xs: 12, sm: 6 }}>
        <ChartCard
          href={navItem("/attendance/schedule/calendar").to}
          period={tDashboard("stats.period.today")}
          title={tDashboard("todayShifts.label")}
          value={
            <Typography component="p" variant="h4">
              {tDashboard("todayShifts.value", {
                count: new Set(shifts.map(({ employeeId }) => employeeId)).size,
              })}
            </Typography>
          }
        >
          <List dense disablePadding>
            {shifts.map((shift) => (
              <ListItem disableGutters key={shift.id}>
                <ListItemText
                  primary={shift.employeeName}
                  secondary={formatScheduledShift(format, shift)}
                />
              </ListItem>
            ))}
          </List>
        </ChartCard>
      </Grid>
    </Grid>
  );
};

export default TodayShifts;
