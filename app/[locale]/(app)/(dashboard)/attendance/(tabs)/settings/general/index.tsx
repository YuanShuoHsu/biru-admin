"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useFormatter, useTranslations } from "next-intl";
import { useCallback } from "react";

import SettingsDialog, { type SettingsSection } from "./SettingsDialog";

import MissingPayrollSettings from "../../../MissingPayrollSettings";
import SectionCard from "../../../SectionCard";

import { STORE_TIMEZONE } from "@/constants/timezone";

import { useMonthFormat } from "@/hooks/useMonthFormat";

import { Chip, Stack } from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  AttendanceSettings,
  OccupationalIndustryRate,
} from "@/types/attendance";
import type { Organization } from "@/types/organizations";

import { getMissingPayrollSettings } from "@/utils/attendance";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

const StyledStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

const SETTING_SECTIONS = {
  clock: [
    "latitude",
    "longitude",
    "radiusMeters",
    "allowedIps",
    "graceMinutes",
  ],
  payroll: ["payday", "overtimeAgreedFrom", "overtimeExtensionPeriods"],
  insurance: [
    "occupationalIndustryCode",
    "occupationalExperienceRateMicros",
    "laborInsuranceUnitCode",
    "voluntaryLaborInsuranceFrom",
  ],
} as const satisfies Record<
  SettingsSection,
  readonly (keyof AttendanceSettings)[]
>;

const SECTIONS = ["clock", "payroll", "insurance"] as const;

type SettingKey = (typeof SETTING_SECTIONS)[SettingsSection][number];

interface SettingsProps {
  occupationalIndustryRates: OccupationalIndustryRate[];
  organization: Organization;
  settings: AttendanceSettings | null;
}

const Settings = ({
  occupationalIndustryRates,
  organization: { slug: organizationSlug },
  settings,
}: SettingsProps) => {
  const format = useFormatter();

  const monthFormat = useMonthFormat();

  const tAttendance = useTranslations("attendance");
  const tCommon = useTranslations("common");

  const { setDialog } = useDialogStore((state) => state);

  const handleUpdateSettings = useCallback(
    (section: SettingsSection) =>
      setDialog({
        confirmText: tAttendance("save"),
        content: (
          <SettingsDialog
            occupationalIndustryRates={occupationalIndustryRates}
            organizationSlug={organizationSlug}
            section={section}
            settings={settings}
          />
        ),
        formId: "attendance-settings-form",
        open: true,
        title: tAttendance(`settings.sections.${section}.update`),
      }),
    [
      occupationalIndustryRates,
      organizationSlug,
      setDialog,
      settings,
      tAttendance,
    ],
  );

  const periodLabel = (month: string) => {
    const start = dayjs.tz(`${month}-01`, STORE_TIMEZONE);

    return [start, start.add(2, "month")]
      .map((month) => month.format(monthFormat))
      .join(" – ");
  };

  const chips = (values: string[], label = (value: string) => value) => (
    <StyledStack direction="row">
      {values.map((value) => (
        <Chip
          key={value}
          label={label(value)}
          size="small"
          variant="outlined"
        />
      ))}
    </StyledStack>
  );

  const percent = (micros: number) =>
    format.number(micros / 1000000, {
      maximumFractionDigits: 6,
      style: "percent",
    });

  const settingValue = (
    {
      occupationalExperienceRateMicros,
      occupationalIndustryCode,
      ...values
    }: AttendanceSettings,
    key: SettingKey,
  ) => {
    if (key === "overtimeExtensionPeriods")
      return values.overtimeExtensionPeriods.length
        ? chips(values.overtimeExtensionPeriods, periodLabel)
        : tAttendance("overtimeExtensionPeriods.none");

    if (key === "occupationalIndustryCode") {
      const industry = occupationalIndustryRates.find(
        ({ code }) => code === occupationalIndustryCode,
      );

      return industry
        ? `${industry.industry}${tCommon("middleDot")}${percent(industry.rateMicros)}`
        : (occupationalIndustryCode ??
            tAttendance("occupationalIndustryCode.none"));
    }

    if (key === "occupationalExperienceRateMicros")
      return occupationalExperienceRateMicros == null
        ? tAttendance("occupationalExperienceRateMicros.none")
        : percent(occupationalExperienceRateMicros);

    if (key === "payday")
      return values.payday == null
        ? tAttendance("payday.none")
        : tAttendance("payday.value", {
            day: values.payday,
            nextMonth: String(values.paydayNextMonth),
          });

    if (key === "overtimeAgreedFrom")
      return values.overtimeAgreedFrom
        ? format.dateTime(
            dayjs.tz(values.overtimeAgreedFrom, STORE_TIMEZONE).toDate(),
            "date",
          )
        : tAttendance("overtimeAgreedFrom.none");

    if (key === "voluntaryLaborInsuranceFrom")
      return values.voluntaryLaborInsuranceFrom
        ? dayjs
            .tz(`${values.voluntaryLaborInsuranceFrom}-01`, STORE_TIMEZONE)
            .format(monthFormat)
        : tAttendance("voluntaryLaborInsuranceFrom.none");

    if (key === "laborInsuranceUnitCode")
      return (
        values.laborInsuranceUnitCode ??
        tAttendance("laborInsuranceUnitCode.none")
      );

    const value = values[key];

    return Array.isArray(value)
      ? chips(value)
      : format.number(value, {
          maximumFractionDigits: 6,
        });
  };

  return (
    <>
      {settings && (
        <MissingPayrollSettings missing={getMissingPayrollSettings(settings)} />
      )}
      {SECTIONS.map((section) => (
        <SectionCard
          actions={[
            {
              disabled: !settings && section !== "clock",
              label: tAttendance(`settings.sections.${section}.update`),
              onClick: () => handleUpdateSettings(section),
            },
          ]}
          empty={tAttendance(
            section === "clock" ? "settings.empty" : "settings.clockFirst",
          )}
          items={
            settings
              ? SETTING_SECTIONS[section].map((key) => ({
                  label: tAttendance(`${key}.label`),
                  value: settingValue(settings, key),
                }))
              : []
          }
          key={section}
          title={tAttendance(`settings.sections.${section}.label`)}
        />
      ))}
    </>
  );
};

export default Settings;
