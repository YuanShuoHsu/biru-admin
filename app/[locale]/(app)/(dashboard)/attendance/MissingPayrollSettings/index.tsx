"use client";

import { useFormatter, useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Alert } from "@mui/material";

import type { PayrollSetting } from "@/utils/attendance";

interface MissingPayrollSettingsProps {
  action?: ReactNode;
  missing: PayrollSetting[];
}

const MissingPayrollSettings = ({
  action,
  missing,
}: MissingPayrollSettingsProps) => {
  const format = useFormatter();

  const tAttendance = useTranslations("attendance");

  if (!missing.length) return null;

  return (
    <Alert action={action} severity="warning">
      {tAttendance("settings.missing", {
        fields: format.list(
          missing.map((key) => tAttendance(`${key}.label`)),
          "enumeration",
        ),
      })}
    </Alert>
  );
};

export default MissingPayrollSettings;
