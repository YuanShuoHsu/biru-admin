"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useFormatter, useTranslations } from "next-intl";

import { STORE_TIMEZONE } from "@/constants/timezone";

import { useFormatMoney } from "@/hooks/useFormatMoney";
import { useMonthFormat } from "@/hooks/useMonthFormat";
import { usePayslipDialog } from "@/hooks/usePayslipDialog";

import {
  Button,
  Card,
  CardContent,
  LinearProgress,
  List,
  ListItem,
  ListItemText,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import type { PayrollStatementListItem } from "@/types/attendance";

import { fromCents } from "@/utils/attendance";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

const StatementListItem = styled(ListItem)(({ theme }) => ({
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

interface StatementsCardProps {
  currency: string;
  hasMore: boolean;
  loading: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  statements: PayrollStatementListItem[];
}

const StatementsCard = ({
  currency,
  hasMore,
  loading,
  loadingMore,
  onLoadMore,
  statements,
}: StatementsCardProps) => {
  const showPayslip = usePayslipDialog(currency);

  const format = useFormatter();
  const formatMoney = useFormatMoney();

  const monthFormat = useMonthFormat();

  const tAttendance = useTranslations("attendance");

  const money = (cents: string) =>
    formatMoney(fromCents(cents), currency, { minimumFractionDigits: 2 });

  const monthOf = ({ month }: PayrollStatementListItem) =>
    dayjs(month).format(monthFormat);

  const paidOnOf = ({ paidOn }: PayrollStatementListItem) =>
    paidOn
      ? format.dateTime(dayjs.tz(paidOn, STORE_TIMEZONE).toDate(), "date")
      : "";

  return (
    <Card variant="outlined">
      <CardContent>
        <Typography variant="h6">{tAttendance("payslips.label")}</Typography>
        {statements.length ? (
          <List aria-label={tAttendance("payslips.label")} disablePadding>
            {statements.map((statement, index) => {
              const paidOn = paidOnOf(statement);

              return (
                <StatementListItem
                  disableGutters
                  divider={index < statements.length - 1}
                  key={statement.id}
                >
                  <ListItemText
                    primary={monthOf(statement)}
                    secondary={
                      <>
                        {tAttendance("net")}{" "}
                        {money(statement.snapshot.netCents)}
                        {paidOn && (
                          <>
                            <br />
                            {tAttendance("paidOn")} {paidOn}
                          </>
                        )}
                      </>
                    }
                  />
                  <Button onClick={() => showPayslip(statement)} size="small">
                    {tAttendance("payslips.view")}
                  </Button>
                </StatementListItem>
              );
            })}
          </List>
        ) : loading ? (
          <LinearProgress />
        ) : (
          <Typography color="textSecondary">
            {tAttendance("payslips.empty")}
          </Typography>
        )}
        {hasMore && (
          <Button loading={loadingMore} onClick={onLoadMore}>
            {tAttendance("mine.showMore")}
          </Button>
        )}
      </CardContent>
    </Card>
  );
};

export default StatementsCard;
