"use client";

import { useFormatter, useTranslations } from "next-intl";

import ChartCard from "../ChartCard";

import { useRoutes } from "@/hooks/useRoutes";

import { Grid, Typography } from "@mui/material";

import PunchCard from "@/app/[locale]/(app)/(dashboard)/attendance/(tabs)/mine/shifts/PunchCard";

import type { AttendanceShift } from "@/types/attendance";

import { formatScheduledShift } from "@/utils/attendance";

interface MyShiftsProps {
  nextShift?: AttendanceShift;
  organizationSlug: string;
  punchableShifts: AttendanceShift[];
}

const MyShifts = ({
  nextShift,
  organizationSlug,
  punchableShifts,
}: MyShiftsProps) => {
  const format = useFormatter();

  const tAttendance = useTranslations("attendance");
  const tDashboard = useTranslations("dashboard");

  const navItem = useRoutes();

  return (
    <>
      <Typography component="h2" variant="h6">
        {tAttendance("mine.label")}
      </Typography>
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6 }}>
          <PunchCard
            organizationSlug={organizationSlug}
            shifts={punchableShifts}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <ChartCard
            href={navItem("/attendance/mine/shifts").to}
            period={nextShift?.teamName ?? ""}
            title={tDashboard("myShifts.next")}
            value={
              <Typography component="p" variant="h6">
                {nextShift
                  ? formatScheduledShift(format, nextShift)
                  : tDashboard("myShifts.empty")}
              </Typography>
            }
          />
        </Grid>
      </Grid>
    </>
  );
};

export default MyShifts;
