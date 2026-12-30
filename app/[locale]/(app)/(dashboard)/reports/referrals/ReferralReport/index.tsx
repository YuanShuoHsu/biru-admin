"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import useSWR from "swr";

import {
  MONTH_FORMAT,
  resolveReportMonth,
  toStoreDate,
} from "../../definitions";

import DetailsCard from "@/components/DetailsCard";
import ErrorAlert from "@/components/ErrorAlert";

import { STORE_TIMEZONE } from "@/constants/timezone";

import { useFormatMoney } from "@/hooks/useFormatMoney";
import { useMonthFormat } from "@/hooks/useMonthFormat";

import {
  Paper,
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
import { DatePicker } from "@mui/x-date-pickers/DatePicker";

import type {
  ReferralReport as ReferralReportType,
  ReferralStoreReport,
} from "@/types/reports";

const FIELDS = [
  "referred",
  "converted",
  "rewarded",
  "points",
  "coupons",
] as const;

const ToolbarStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  flexWrap: "wrap",
  gap: theme.spacing(2),
  justifyContent: "space-between",
}));

interface ReferralReportProps {
  organizationSlug?: string;
}

const ReferralReport = ({ organizationSlug }: ReferralReportProps) => {
  const [month, setMonth] = useState(() => resolveReportMonth(undefined));

  const formatMoney = useFormatMoney();

  const monthFormat = useMonthFormat();

  const tReports = useTranslations("reports");

  const { data, error, mutate } = useSWR<
    ReferralReportType | ReferralStoreReport
  >(
    `${organizationSlug ? `/api/organizations/${organizationSlug}` : "/api"}/referral-reports?month=${month}`,
  );
  const stores = data && ("stores" in data ? data.stores : [data]);

  return (
    <>
      <ToolbarStack direction="row">
        <Typography component="h2" variant="h6">
          {tReports("referrals.report.label")}
        </Typography>
        <DatePicker
          disableFuture
          format={monthFormat}
          label={tReports("customers.month")}
          minDate={toStoreDate("2000-01-01")}
          onChange={(value, { validationError }) => {
            if (!validationError && value?.isValid())
              setMonth(value.format(MONTH_FORMAT));
          }}
          timezone={STORE_TIMEZONE}
          value={toStoreDate(`${month}-01`)}
          views={["year", "month"]}
        />
      </ToolbarStack>
      {error ? (
        <ErrorAlert onRetry={() => mutate()} />
      ) : !data || !stores ? (
        <Skeleton aria-busy height={240} variant="rounded" />
      ) : (
        <>
          {"stores" in data && (
            <DetailsCard
              items={FIELDS.map((field) => ({
                key: field,
                label: tReports(`referrals.report.${field}`),
                value: data[field],
              }))}
            />
          )}
          <TableContainer component={Paper} variant="outlined">
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>{tReports("referrals.report.store")}</TableCell>
                  <TableCell align="right">
                    {tReports("referrals.report.orders")}
                  </TableCell>
                  <TableCell align="right">
                    {tReports("referrals.report.discount")}
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {stores.map(
                  ({
                    currency,
                    discount,
                    orders,
                    organizationId,
                    organizationName,
                  }) => (
                    <TableRow key={organizationId}>
                      <TableCell>{organizationName}</TableCell>
                      <TableCell align="right">{orders}</TableCell>
                      <TableCell align="right">
                        {formatMoney(Number(discount), currency)}
                      </TableCell>
                    </TableRow>
                  ),
                )}
                {!stores.length && (
                  <TableRow>
                    <TableCell align="center" colSpan={3}>
                      {tReports("referrals.report.empty")}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </>
      )}
      <Typography color="textSecondary" variant="body2">
        {tReports("referrals.report.note")}
      </Typography>
    </>
  );
};

export default ReferralReport;
