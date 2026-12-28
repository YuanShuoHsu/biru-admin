"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useFormatter, useTranslations } from "next-intl";

import { STORE_TIMEZONE } from "@/constants/timezone";

import { useFieldsDialog } from "@/hooks/useFieldsDialog";
import { useFormatMoney } from "@/hooks/useFormatMoney";
import { useMonthFormat } from "@/hooks/useMonthFormat";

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

import { fromCents, getPayrollFields } from "@/utils/attendance";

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
  const showFields = useFieldsDialog();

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

  const handleView = (statement: PayrollStatementListItem) =>
    showFields(
      `${tAttendance("payslips.label")} ${monthOf(statement)}`,
      [
        [tAttendance("paidOn"), paidOnOf(statement)],
        ...getPayrollFields(tAttendance, format, money).map(
          ({ getValue, label }) => [label, getValue(statement.snapshot)],
        ),
      ].filter(([, value]) => value && value !== money("0")),
    );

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
                  <Button onClick={() => handleView(statement)} size="small">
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
