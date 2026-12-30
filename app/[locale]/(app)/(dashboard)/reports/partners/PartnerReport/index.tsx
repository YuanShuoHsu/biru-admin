"use client";

import { useFormatter, useTranslations } from "next-intl";
import { Fragment, useState } from "react";
import useSWR from "swr";

import { resolveReportMonth } from "../../definitions";

import ErrorAlert from "@/components/ErrorAlert";
import ReportMonthToolbar from "@/components/ReportMonthToolbar";

import { useFormatMoney } from "@/hooks/useFormatMoney";

import {
  Paper,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import type {
  PartnerReport as PartnerReportType,
  PartnerStoreReport,
} from "@/types/reports";

const HeaderCell = styled(TableCell)({ whiteSpace: "nowrap" });

const REACH_FIELDS = ["clicks", "claims", "refusals"] as const;

const RESULT_FIELDS = [
  "orders",
  "newCustomers",
  "revenue",
  "commission",
  "treats",
  "treatCost",
] as const;

type Results = Pick<
  PartnerStoreReport["partners"][number],
  (typeof RESULT_FIELDS)[number] | "unpricedTreatItems"
>;

interface PartnerReportProps {
  organizationSlug?: string;
}

const PartnerReport = ({ organizationSlug }: PartnerReportProps) => {
  const [month, setMonth] = useState(() => resolveReportMonth(undefined));

  const format = useFormatter();

  const formatMoney = useFormatMoney();

  const tReports = useTranslations("reports");

  const { data, error, mutate } = useSWR<
    PartnerReportType | PartnerStoreReport
  >(
    `${organizationSlug ? `/api/organizations/${organizationSlug}` : "/api"}/partner-reports?month=${month}`,
  );

  const renderResults = ({
    commission,
    newCustomers,
    orders,
    revenue,
    treatCost,
    treats,
    unpricedTreatItems,
  }: Results) => (
    <>
      <TableCell align="right">{format.number(orders)}</TableCell>
      <TableCell align="right">{format.number(newCustomers)}</TableCell>
      <TableCell align="right">
        {formatMoney(Number(revenue), data?.currency)}
      </TableCell>
      <TableCell align="right">
        {formatMoney(commission, data?.currency)}
      </TableCell>
      <TableCell align="right">{format.number(treats)}</TableCell>
      <TableCell align="right">
        {formatMoney(treatCost, data?.currency)}
        {!!unpricedTreatItems && (
          <Typography color="warning" component="div" variant="caption">
            {tReports("partners.unpricedTreatItems", {
              count: unpricedTreatItems,
            })}
          </Typography>
        )}
      </TableCell>
    </>
  );

  return (
    <>
      <ReportMonthToolbar
        description={tReports("partners.note")}
        label={tReports("partners.month")}
        month={month}
        onMonthChange={setMonth}
      />
      {error ? (
        <ErrorAlert onRetry={() => mutate()} />
      ) : !data ? (
        <Skeleton aria-busy height={240} variant="rounded" />
      ) : (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <HeaderCell>{tReports("partners.partner")}</HeaderCell>
                {!organizationSlug && (
                  <HeaderCell>{tReports("partners.store")}</HeaderCell>
                )}
                {[
                  ...(organizationSlug ? [] : REACH_FIELDS),
                  ...RESULT_FIELDS,
                ].map((field) => (
                  <HeaderCell align="right" key={field}>
                    {tReports(`partners.${field}`)}
                  </HeaderCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {data.partners.map((partner) => (
                <Fragment key={partner.partnerId}>
                  <TableRow>
                    <TableCell>{partner.partnerName}</TableCell>
                    {"stores" in partner && (
                      <>
                        <TableCell>{tReports("partners.allStores")}</TableCell>
                        {REACH_FIELDS.map((field) => (
                          <TableCell align="right" key={field}>
                            {format.number(partner[field])}
                          </TableCell>
                        ))}
                      </>
                    )}
                    {renderResults(partner)}
                  </TableRow>
                  {"stores" in partner &&
                    partner.stores.map((store) => (
                      <TableRow key={store.organizationId}>
                        <TableCell />
                        <TableCell>{store.organizationName}</TableCell>
                        <TableCell colSpan={REACH_FIELDS.length} />
                        {renderResults(store)}
                      </TableRow>
                    ))}
                </Fragment>
              ))}
              {!data.partners.length && (
                <TableRow>
                  <TableCell
                    align="center"
                    colSpan={
                      RESULT_FIELDS.length +
                      (organizationSlug ? 1 : REACH_FIELDS.length + 2)
                    }
                  >
                    {tReports("partners.empty")}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </>
  );
};

export default PartnerReport;
