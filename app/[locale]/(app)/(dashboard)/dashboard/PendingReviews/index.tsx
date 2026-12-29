"use client";

import { useTranslations } from "next-intl";

import ChartCard from "../ChartCard";

import { ATTENDANCE_PENDING_PATH } from "@/constants/attendance";

import { useRoutes } from "@/hooks/useRoutes";

import { Grid, Typography } from "@mui/material";

interface PendingReviewsProps {
  count: number;
}

const PendingReviews = ({ count }: PendingReviewsProps) => {
  const tDashboard = useTranslations("dashboard");

  const navItem = useRoutes();

  return (
    <Grid size={{ xs: 12, sm: 6 }}>
      <ChartCard
        href={navItem(ATTENDANCE_PENDING_PATH).to}
        period={tDashboard("today.pendingPeriod")}
        title={tDashboard("today.pending")}
        value={
          <Typography component="p" variant="h4">
            {tDashboard("today.pendingValue", { count })}
          </Typography>
        }
      />
    </Grid>
  );
};

export default PendingReviews;
