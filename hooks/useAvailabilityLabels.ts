import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useFormatter, useTranslations } from "next-intl";
import { useMemo } from "react";

import { STORE_TIMEZONE } from "@/constants/timezone";

import type { AttendanceAvailability } from "@/types/attendance";

import { toAvailabilityHours, toClockEndTime } from "@/utils/attendance";
import { formatOpeningHoursForDisplay } from "@/utils/openingHours";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

export const useAvailabilityLabels = () => {
  const format = useFormatter();

  const tAttendance = useTranslations("attendance");
  const tCommon = useTranslations("common");

  return useMemo(
    () => ({
      exceptionLabels: (exceptions: AttendanceAvailability["exceptions"]) =>
        [...new Set(exceptions.map(({ date }) => date))].map((date) => {
          const slots = exceptions
            .filter((exception) => exception.date === date)
            .map(({ endTime, startTime }) =>
              startTime && endTime
                ? `${startTime}–${toClockEndTime(endTime)}`
                : tAttendance("availability.unavailable"),
            );

          return `${format.dateTime(dayjs.tz(date, STORE_TIMEZONE).toDate(), "date")}　${slots.join(tCommon("delimiter"))}`;
        }),
      weeklyLabels: (weekly: AttendanceAvailability["weekly"]) =>
        formatOpeningHoursForDisplay(toAvailabilityHours(weekly), {
          allDayLabel: tAttendance("availability.allDay"),
          delimiter: tCommon("delimiter"),
          formatDay: (day) => tCommon(`location.openingHours.${day}`),
          formatNextDayTime: (time) =>
            tCommon("location.openingHours.nextDayTime", { time }),
          rangeSeparator: tCommon("location.openingHours.rangeSeparator"),
        }),
    }),
    [format, tAttendance, tCommon],
  );
};
