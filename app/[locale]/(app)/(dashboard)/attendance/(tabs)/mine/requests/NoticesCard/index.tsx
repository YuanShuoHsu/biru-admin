"use client";

import dayjs from "dayjs";
import { useFormatter, useTranslations } from "next-intl";

import { useFormatMoney } from "@/hooks/useFormatMoney";
import { useMonthFormat } from "@/hooks/useMonthFormat";

import {
  Button,
  Card,
  CardContent,
  Grid,
  List,
  ListItem,
  ListItemText,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { AttendanceAnnualLeaveNotice } from "@/types/attendance";

import { formatLeaveDuration, fromCents } from "@/utils/attendance";
import { printFields } from "@/utils/print";

const NoticeListItem = styled(ListItem)(({ theme }) => ({
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

interface NoticesCardProps {
  currency: string;
  notices: AttendanceAnnualLeaveNotice[];
}

const NoticesCard = ({ currency, notices }: NoticesCardProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();
  const formatMoney = useFormatMoney();

  const monthFormat = useMonthFormat();

  const tAttendance = useTranslations("attendance");

  const date = (value: string) => format.dateTime(new Date(value), "date");

  const duration = (minutes: number) =>
    formatLeaveDuration(tAttendance, minutes, false);

  const periodOf = ({ periodEnd, periodStart }: AttendanceAnnualLeaveNotice) =>
    `${date(periodStart)} – ${date(periodEnd)}`;

  const fieldsOf = (notice: AttendanceAnnualLeaveNotice) =>
    [
      [tAttendance("employee"), notice.employeeName],
      [tAttendance("annualLeaveNotices.periodStart"), date(notice.periodStart)],
      [tAttendance("annualLeaveNotices.periodEnd"), date(notice.periodEnd)],
      [
        tAttendance("annualLeaveNotices.notifiedAt"),
        notice.notifiedAt ? date(notice.notifiedAt) : "",
      ],
      [tAttendance("grantedMinutes"), duration(notice.grantedMinutes)],
      [
        tAttendance("annualLeaveNotices.carriedIn"),
        notice.carriedInMinutes ? duration(notice.carriedInMinutes) : "",
      ],
      [tAttendance("usedMinutes"), duration(notice.usedMinutes)],
      [
        tAttendance("annualLeaveNotices.dates"),
        format.list(
          notice.leaves.map(({ endsAt, startsAt }) =>
            format.dateTimeRange(
              new Date(startsAt),
              new Date(endsAt),
              "dateTime",
            ),
          ),
          "enumeration",
        ),
      ],
      [
        tAttendance("annualLeaveNotices.unused"),
        duration(notice.unusedMinutes),
      ],
      [
        tAttendance("annualLeaveNotices.settlement"),
        tAttendance(`annualLeaveNotices.settlements.${notice.settlement}`),
      ],
      [
        tAttendance("annualLeaveNotices.payout"),
        format.list(
          notice.payouts.map(({ amountCents, month }) =>
            tAttendance("annualLeaveNotices.payoutMonth", {
              amount: formatMoney(fromCents(amountCents), currency, {
                minimumFractionDigits: 2,
              }),
              month: dayjs(month).format(monthFormat),
            }),
          ),
          "enumeration",
        ),
      ],
    ].map(([label, value]) => [label, value || "—"]);

  const handleView = (notice: AttendanceAnnualLeaveNotice) => {
    const fields = fieldsOf(notice);
    const title = tAttendance("annualLeaveNotices.label");

    setDialog({
      confirmText: tAttendance("withholding.print"),
      content: (
        <Grid container spacing={2}>
          {fields.map(([label, value]) => (
            <Grid key={label} size={{ xs: 12, sm: 6 }}>
              <Typography color="textSecondary" variant="body2">
                {label}
              </Typography>
              <Typography>{value}</Typography>
            </Grid>
          ))}
        </Grid>
      ),
      onConfirm: async () => printFields(title, fields),
      open: true,
      title,
    });
  };

  return (
    <Card variant="outlined">
      <CardContent>
        <Typography variant="h6">
          {tAttendance("annualLeaveNotices.label")}
        </Typography>
        <List
          aria-label={tAttendance("annualLeaveNotices.label")}
          disablePadding
        >
          {notices.map((notice, index) => (
            <NoticeListItem
              disableGutters
              divider={index < notices.length - 1}
              key={notice.id}
            >
              <ListItemText
                primary={periodOf(notice)}
                secondary={tAttendance(
                  `annualLeaveNotices.settlements.${notice.settlement}`,
                )}
              />
              <Button onClick={() => handleView(notice)} size="small">
                {tAttendance("requests.viewNotice")}
              </Button>
            </NoticeListItem>
          ))}
        </List>
      </CardContent>
    </Card>
  );
};

export default NoticesCard;
