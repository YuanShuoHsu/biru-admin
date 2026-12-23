"use client";

import { useTranslations } from "next-intl";

import ReportMonthToolbar from "@/components/ReportMonthToolbar";

interface PointReportToolbarProps {
  accountingValuePerPoint: string | null;
  month: string;
  onMonthChange: (month: string) => void;
}

const PointReportToolbar = ({
  accountingValuePerPoint,
  ...props
}: PointReportToolbarProps) => {
  const tPointReports = useTranslations("pointReports");

  return (
    <ReportMonthToolbar
      {...props}
      description={
        accountingValuePerPoint != null
          ? tPointReports("accountingValuePerPoint", {
              value: Number(accountingValuePerPoint),
            })
          : tPointReports("accountingValueUnset")
      }
      label={tPointReports("month")}
    />
  );
};

export default PointReportToolbar;
