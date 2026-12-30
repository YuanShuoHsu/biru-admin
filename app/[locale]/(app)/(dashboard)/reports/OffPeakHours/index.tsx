"use client";

import { useFormatter, useTranslations } from "next-intl";
import useSWR from "swr";

import { toStoreDate } from "../definitions";

import ErrorAlert from "@/components/ErrorAlert";

import {
  Alert,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { openingHoursDayValues } from "@/types/api";
import type { OffPeakHoursResponse } from "@/types/reports";

import { fetcher } from "@/utils/fetcher";
import { formatOpeningHoursForDisplay } from "@/utils/openingHours";

const SummaryStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
}));

const LegendStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  columnGap: theme.spacing(3),
  rowGap: theme.spacing(0.5),
}));

const HeaderCell = styled(TableCell)(({ theme }) => ({
  paddingInline: theme.spacing(0.5),
  whiteSpace: "nowrap",
})) as typeof TableCell;

const HourCell = styled(TableCell, {
  shouldForwardProp: (prop) => prop !== "intensity" && prop !== "isOffPeak",
})<{ intensity: number; isOffPeak: boolean }>(
  ({ intensity, isOffPeak, theme }) => ({
    backgroundColor: `color-mix(in srgb, ${theme.vars.palette.info.main} ${Math.round(intensity * 45)}%, ${theme.vars.palette.background.paper})`,
    border: `1px solid ${theme.vars.palette.background.paper}`,
    ...(isOffPeak && {
      fontWeight: theme.typography.fontWeightBold,
      outline: `2px solid ${theme.vars.palette.warning.main}`,
      outlineOffset: -2,
    }),
  }),
);

interface OffPeakHoursProps {
  organizationSlug: string;
}

const OffPeakHours = ({ organizationSlug }: OffPeakHoursProps) => {
  const format = useFormatter();

  const tCommon = useTranslations("common");
  const tReports = useTranslations("reports");

  const { data, error, mutate } = useSWR(
    `/api/organizations/${organizationSlug}/reports/off-peak-hours`,
    (url: string) => fetcher<OffPeakHoursResponse>(url),
  );

  if (error) return <ErrorAlert onRetry={() => mutate()} />;
  if (!data) return <Skeleton height={320} variant="rounded" />;

  const { averageOrders, hasEnoughData, hours, suggestedHours } = data;

  const formatDate = (date: string) =>
    format.dateTime(toStoreDate(date).toDate(), "date");

  const openHours = hours.map(({ hour }) => hour);
  const firstHour = Math.min(...openHours);
  const columns = hours.length
    ? Array.from(
        { length: Math.max(...openHours) - firstHour + 1 },
        (_, index) => firstHour + index,
      )
    : [];
  const busiest = Math.max(...hours.map((slot) => slot.averageOrders));

  return (
    <>
      <SummaryStack>
        <Typography component="h2" variant="subtitle2">
          {tReports("offPeakHours.title")}
        </Typography>
        {!hasEnoughData ? (
          <Alert severity="info">{tReports("offPeakHours.insufficient")}</Alert>
        ) : suggestedHours ? (
          <Typography variant="body2">
            {tReports("offPeakHours.suggested", {
              hours: formatOpeningHoursForDisplay(suggestedHours, {
                allDayLabel: tCommon("location.openingHours.allDay"),
                delimiter: tCommon("delimiter"),
                formatDay: (day) => tCommon(`location.openingHours.${day}`),
                formatNextDayTime: (time) =>
                  tCommon("location.openingHours.nextDayTime", { time }),
                rangeSeparator: tCommon("location.openingHours.rangeSeparator"),
              }).join(tCommon("delimiter")),
            })}
          </Typography>
        ) : (
          <Typography variant="body2">
            {tReports("offPeakHours.none")}
          </Typography>
        )}
        <Typography color="textSecondary" variant="body2">
          {tReports("offPeakHours.note", {
            since: formatDate(data.since),
            until: formatDate(data.until),
          })}
        </Typography>
      </SummaryStack>
      {averageOrders !== null && (
        <>
          <TableContainer>
            <Table
              aria-label={tReports("offPeakHours.table")}
              padding="none"
              size="small"
            >
              <TableHead>
                <TableRow>
                  <TableCell />
                  {columns.map((hour) => (
                    <HeaderCell align="center" key={hour}>
                      {`${String(hour).padStart(2, "0")}:00`}
                    </HeaderCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {openingHoursDayValues.map((day) => (
                  <TableRow key={day}>
                    <HeaderCell component="th" scope="row">
                      {tCommon(`location.openingHours.${day}`)}
                    </HeaderCell>
                    {columns.map((hour) => {
                      const slot = hours.find(
                        (candidate) =>
                          candidate.day === day && candidate.hour === hour,
                      );

                      return slot ? (
                        <HourCell
                          align="center"
                          intensity={busiest && slot.averageOrders / busiest}
                          isOffPeak={slot.isOffPeak}
                          key={hour}
                        >
                          {format.number(slot.averageOrders)}
                        </HourCell>
                      ) : (
                        <TableCell key={hour} />
                      );
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
          <LegendStack direction="row">
            <Typography color="textSecondary" variant="body2">
              {tReports("offPeakHours.average", { count: averageOrders })}
            </Typography>
            {suggestedHours && (
              <Typography color="textSecondary" variant="body2">
                {tReports("offPeakHours.legend")}
              </Typography>
            )}
          </LegendStack>
        </>
      )}
    </>
  );
};

export default OffPeakHours;
