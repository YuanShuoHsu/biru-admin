"use client";

import { useFormatter, useTranslations } from "next-intl";
import useSWR from "swr";

import { toStoreDate } from "@/app/[locale]/(app)/(dashboard)/reports/definitions";

import { RESERVATIONS_REFRESH_MS } from "@/constants/reservations";

import { Alert, AlertTitle, Button, Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import type { OverdueReservationDay } from "@/types/reservations";

import { getOverdueReservationDaysUrl } from "@/utils/reservations";

const DayStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  gap: theme.spacing(1),
  marginTop: theme.spacing(1),
}));

interface OverdueReservationsAlertProps {
  date: string;
  onDateSelect: (date: string) => void;
  organizationSlug: string;
}

const OverdueReservationsAlert = ({
  date: currentDate,
  onDateSelect,
  organizationSlug,
}: OverdueReservationsAlertProps) => {
  const format = useFormatter();

  const tReservations = useTranslations("reservations");

  const { data: days } = useSWR<OverdueReservationDay[]>(
    getOverdueReservationDaysUrl(organizationSlug),
    { refreshInterval: RESERVATIONS_REFRESH_MS },
  );

  if (!days?.length) return null;

  return (
    <Alert severity="warning">
      <AlertTitle>
        {tReservations("overdueDays.title", {
          count: days.reduce((total, { count }) => total + count, 0),
        })}
      </AlertTitle>
      <Typography variant="body2">
        {tReservations("overdueDays.hint")}
      </Typography>
      <DayStack direction="row">
        {days.map(({ count, date }) => (
          <Button
            color="inherit"
            disabled={date === currentDate}
            key={date}
            onClick={() => onDateSelect(date)}
            size="small"
            variant="outlined"
          >
            {tReservations("overdueDays.day", {
              count,
              date: format.dateTime(toStoreDate(date).toDate(), "monthDay"),
            })}
          </Button>
        ))}
      </DayStack>
    </Alert>
  );
};

export default OverdueReservationsAlert;
