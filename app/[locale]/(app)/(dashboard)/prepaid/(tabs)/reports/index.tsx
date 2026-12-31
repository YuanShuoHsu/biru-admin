"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useMemo } from "react";

import DataGrid from "@/components/DataGrid";
import ReportMonthToolbar, {
  useReportMonth,
} from "@/components/ReportMonthToolbar";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";

import { useFormatMoney } from "@/hooks/useFormatMoney";

import { Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";
import { type GridColDef, useGridApiRef } from "@mui/x-data-grid";

import type { PrepaidReport } from "@/types/prepaid";

const TOTAL_FIELDS = ["sold", "redeemed", "refunded", "outstanding"] as const;

const TotalStack = styled(Stack)(({ theme }) => ({
  columnGap: theme.spacing(4),
  flexWrap: "wrap",
  rowGap: theme.spacing(1),
}));

interface PrepaidReportsProps {
  report: PrepaidReport;
}

const PrepaidReports = ({ report }: PrepaidReportsProps) => {
  const apiRef = useGridApiRef();

  const { changeMonth, isPending, month } = useReportMonth(report.month);

  const format = useFormatter();

  const formatMoney = useFormatMoney();

  const tPrepaid = useTranslations("prepaid");

  const columns = useMemo<GridColDef[]>(
    () => [
      {
        field: "organizationName",
        headerName: tPrepaid("reports.organizationName"),
      },
      {
        field: "redeemedQuantity",
        headerName: tPrepaid("reports.redeemedQuantity"),
        type: "number",
        valueFormatter: (value: number) => format.number(value),
      },
      {
        field: "redeemedAmount",
        headerName: tPrepaid("reports.redeemedAmount"),
        type: "number",
        valueFormatter: (value: number) => formatMoney(value, null),
      },
      {
        field: "giftRedeemedQuantity",
        headerName: tPrepaid("reports.giftRedeemedQuantity"),
        type: "number",
        valueFormatter: (value: number) => format.number(value),
      },
    ],
    [format, formatMoney, tPrepaid],
  );

  useEffect(() => {
    const timeout = setTimeout(
      () => apiRef.current?.autosizeColumns(autosizeOptions),
      0,
    );

    return () => clearTimeout(timeout);
  }, [apiRef, report.month]);

  return (
    <>
      <ReportMonthToolbar
        description={tPrepaid("reports.description")}
        label={tPrepaid("reports.month")}
        month={month}
        onMonthChange={changeMonth}
      />
      <TotalStack direction="row">
        {TOTAL_FIELDS.map((field) => (
          <Stack key={field}>
            <Typography color="textSecondary" variant="caption">
              {tPrepaid(`reports.total.${field}`)}
            </Typography>
            <Typography variant="h6">
              {tPrepaid("reports.total.value", {
                amount: formatMoney(
                  report.total[`${field}Amount`],
                  report.currency,
                ),
                count: report.total[`${field}Quantity`],
              })}
            </Typography>
          </Stack>
        ))}
      </TotalStack>
      <DataGrid
        {...DATA_GRID_PROPS}
        apiRef={apiRef}
        columns={columns}
        getRowId={({ organizationId }) => organizationId}
        loading={isPending}
        rows={report.rows.map((row) => ({ ...row, month: report.month }))}
        slotProps={{
          ...DATA_GRID_PROPS.slotProps,
          toolbar: { exportDateField: "month" },
        }}
      />
    </>
  );
};

export default PrepaidReports;
