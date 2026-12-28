"use client";

import dayjs from "dayjs";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";

import { Add } from "@mui/icons-material";
import {
  Button,
  Card,
  CardContent,
  LinearProgress,
  List,
  ListItem,
  ListItemText,
  Stack,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import type {
  AttendanceLeaveBalance,
  AttendanceLeaveCase,
  AttendanceParentalChild,
} from "@/types/attendance";

import {
  formatLeaveDuration,
  formatPeriod,
  getStatutoryLeaveName,
} from "@/utils/attendance";

const ContentStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
}));

const HeaderStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  flexWrap: "wrap",
  gap: theme.spacing(1),
  justifyContent: "space-between",
}));

const BalanceListItem = styled(ListItem)(({ theme }) => ({
  gap: theme.spacing(2),
}));

const RemainingTypography = styled(Typography)({
  textAlign: "right",
  whiteSpace: "nowrap",
});

const ShowMoreButton = styled(Button)({
  alignSelf: "flex-start",
});

const COLLAPSED_BALANCES = 3;

interface BalancesCardProps {
  balances: AttendanceLeaveBalance[];
  leaveCases: AttendanceLeaveCase[];
  loading?: boolean;
  onCreate?: () => void;
  parentalChildren: AttendanceParentalChild[];
}

const BalancesCard = ({
  balances,
  leaveCases,
  loading = false,
  onCreate,
  parentalChildren,
}: BalancesCardProps) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const format = useFormatter();

  const tAttendance = useTranslations("attendance");

  // endsAt 不含當下，減 1 毫秒才是最後能請的那一天
  const period = (startsAt: string, endsAt: string) =>
    formatPeriod(
      format,
      startsAt,
      dayjs(endsAt).subtract(1, "millisecond").toDate(),
      "date",
    );

  const usage = (granted: number, used: number, calendarLeave: boolean) =>
    tAttendance("requests.usage", {
      granted: formatLeaveDuration(tAttendance, granted, calendarLeave),
      used: formatLeaveDuration(tAttendance, used, calendarLeave),
    });

  const remaining = (minutes: number, calendarLeave: boolean) => (
    <RemainingTypography>
      {tAttendance("requests.remaining", {
        duration: formatLeaveDuration(tAttendance, minutes, calendarLeave),
      })}
    </RemainingTypography>
  );

  const childLabel = ({
    childId,
    leaveTypeStatutoryKind,
  }: AttendanceLeaveCase) =>
    leaveTypeStatutoryKind === "parental" &&
    `${tAttendance("parentalChild")} ${
      parentalChildren.find(({ id }) => id === childId)?.label ??
      tAttendance("errors.parentalChildUnassigned")
    }`;

  const sortedBalances = balances.toSorted(
    (first, second) =>
      second.year - first.year ||
      Number(second.leaveTypeStatutoryKind === "annual") -
        Number(first.leaveTypeStatutoryKind === "annual"),
  );
  const visibleBalances = isExpanded
    ? sortedBalances
    : sortedBalances.slice(0, COLLAPSED_BALANCES);

  return (
    <Card variant="outlined">
      <CardContent>
        <ContentStack>
          <HeaderStack direction="row">
            <Typography variant="h6">
              {tAttendance("requests.balances")}
            </Typography>
            {onCreate && (
              <Button
                onClick={onCreate}
                startIcon={<Add />}
                variant="contained"
              >
                {tAttendance("requests.actions.create")}
              </Button>
            )}
          </HeaderStack>
          {loading ? (
            <LinearProgress />
          ) : sortedBalances.length ? (
            <List aria-label={tAttendance("requests.balances")} disablePadding>
              {visibleBalances.map(
                (
                  {
                    endsAt,
                    grantedMinutes,
                    id,
                    leaveTypeName,
                    leaveTypeStatutoryKind,
                    remainingMinutes,
                    startsAt,
                    usedMinutes,
                    year,
                  },
                  index,
                ) => (
                  <BalanceListItem
                    disableGutters
                    divider={index < visibleBalances.length - 1}
                    key={id}
                  >
                    <ListItemText
                      primary={getStatutoryLeaveName(tAttendance, {
                        name: leaveTypeName,
                        statutoryKind: leaveTypeStatutoryKind,
                      })}
                      secondary={
                        <>
                          {usage(grantedMinutes, usedMinutes, false)}
                          <br />
                          {startsAt && endsAt
                            ? period(startsAt, endsAt)
                            : `${tAttendance("year")} ${year}`}
                        </>
                      }
                    />
                    {remaining(remainingMinutes, false)}
                  </BalanceListItem>
                ),
              )}
            </List>
          ) : (
            <Typography color="textSecondary">
              {tAttendance("requests.balancesEmpty")}
            </Typography>
          )}
          {visibleBalances.length < sortedBalances.length && (
            <ShowMoreButton onClick={() => setIsExpanded(true)}>
              {tAttendance("mine.showMore")}
            </ShowMoreButton>
          )}
          {!!leaveCases.length && (
            <>
              <Typography variant="subtitle1">
                {tAttendance("requests.cases")}
              </Typography>
              <List aria-label={tAttendance("requests.cases")} disablePadding>
                {leaveCases.map((leaveCase, index) => (
                  <BalanceListItem
                    disableGutters
                    divider={index < leaveCases.length - 1}
                    key={leaveCase.id}
                  >
                    <ListItemText
                      primary={getStatutoryLeaveName(tAttendance, {
                        name: leaveCase.leaveTypeName,
                        statutoryKind: leaveCase.leaveTypeStatutoryKind,
                      })}
                      secondary={[
                        usage(
                          leaveCase.grantedMinutes,
                          leaveCase.usedMinutes,
                          leaveCase.calendarLeave,
                        ),
                        period(leaveCase.startsAt, leaveCase.endsAt),
                        `${tAttendance("paidPercent")} ${leaveCase.paidPercent}`,
                        leaveCase.reference &&
                          `${tAttendance("caseReference.label")} ${leaveCase.reference}`,
                        childLabel(leaveCase),
                        leaveCase.reason,
                      ]
                        .filter((line) => line)
                        .map((line) => (
                          <div key={line as string}>{line}</div>
                        ))}
                      slotProps={{ secondary: { component: "div" } }}
                    />
                    {remaining(
                      leaveCase.grantedMinutes - leaveCase.usedMinutes,
                      leaveCase.calendarLeave,
                    )}
                  </BalanceListItem>
                ))}
              </List>
            </>
          )}
        </ContentStack>
      </CardContent>
    </Card>
  );
};

export default BalancesCard;
