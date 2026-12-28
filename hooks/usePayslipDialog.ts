import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useFormatter, useTranslations } from "next-intl";

import { STORE_TIMEZONE } from "@/constants/timezone";

import { useFieldsDialog } from "@/hooks/useFieldsDialog";
import { useFormatMoney } from "@/hooks/useFormatMoney";
import { useMonthFormat } from "@/hooks/useMonthFormat";

import type { PayrollStatementListItem } from "@/types/attendance";

import { fromCents, getPayrollFields } from "@/utils/attendance";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

export const usePayslipDialog = (currency: string) => {
  const showFields = useFieldsDialog();

  const format = useFormatter();
  const formatMoney = useFormatMoney();

  const monthFormat = useMonthFormat();

  const tAttendance = useTranslations("attendance");

  const money = (cents: string) =>
    formatMoney(fromCents(cents), currency, { minimumFractionDigits: 2 });

  return ({ month, paidOn, snapshot }: PayrollStatementListItem) =>
    showFields(
      `${tAttendance("payslips.label")} ${dayjs(month).format(monthFormat)}`,
      [
        [
          tAttendance("paidOn"),
          paidOn
            ? format.dateTime(dayjs.tz(paidOn, STORE_TIMEZONE).toDate(), "date")
            : "",
        ],
        ...getPayrollFields(tAttendance, format, money).map(
          ({ getValue, label }) => [label, getValue(snapshot)],
        ),
      ].filter(([, value]) => value && value !== money("0")),
    );
};
