import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useTranslations } from "next-intl";
import * as z from "zod";

import {
  AVAILABILITY_EXCEPTIONS_MAX,
  WEEKLY_AVAILABILITY_MAX,
} from "@/constants/attendance";
import { STORE_TIMEZONE } from "@/constants/timezone";

import { toWeeklyAvailability } from "@/utils/attendance";
import {
  hasIncompleteOpeningHours,
  hasOpeningHoursConflict,
} from "@/utils/openingHours";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

export const exceptionDateRange = () => {
  const today = dayjs().tz(STORE_TIMEZONE).startOf("day");

  return { maxDate: today.add(1, "year"), minDate: today };
};

export const useAvailabilityFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z.object({
    exceptions: z
      .array(
        z.object({
          date: z.string(),
          endTime: z.string(),
          startTime: z.string(),
          unavailable: z.boolean(),
        }),
      )
      .max(AVAILABILITY_EXCEPTIONS_MAX, {
        error: tValidation("availability.exceptionsMax", {
          max: AVAILABILITY_EXCEPTIONS_MAX,
        }),
      })
      .superRefine((exceptions, ctx) => {
        const { maxDate, minDate } = exceptionDateRange();
        const latest = maxDate.format("YYYY-MM-DD");
        const today = minDate.format("YYYY-MM-DD");

        exceptions.forEach((exception, index) => {
          const { date, endTime, startTime, unavailable } = exception;

          const addIssue = (
            field: "date" | "endTime" | "startTime",
            message: string,
          ) => ctx.addIssue({ code: "custom", message, path: [index, field] });

          const sameDay = exceptions.filter(
            (other) => other !== exception && other.date === date,
          );

          if (!date) addIssue("date", tValidation("availability.dateRequired"));
          else if (date < today || date > latest)
            addIssue("date", tValidation("availability.dateOutOfRange"));
          else if (unavailable && sameDay.length)
            addIssue("date", tValidation("availability.unavailableConflict"));

          if (unavailable) return;

          if (!startTime)
            addIssue("startTime", tValidation("startsAt.required"));

          if (!endTime) addIssue("endTime", tValidation("endsAt.required"));
          else if (endTime <= startTime)
            addIssue("endTime", tValidation("endsAt.afterStartsAt"));
          else if (
            date &&
            startTime &&
            sameDay.some(
              (other) =>
                !other.unavailable &&
                other.startTime &&
                startTime < other.endTime &&
                other.startTime < endTime,
            )
          )
            addIssue("startTime", tValidation("availability.overlap"));
        });
      }),
    weekly: z.string().superRefine((value, ctx) => {
      const addIssue = (message: string) =>
        ctx.addIssue({ code: "custom", message });

      if (hasIncompleteOpeningHours(value))
        return addIssue(tValidation("availability.weeklyInvalid"));

      const slots = toWeeklyAvailability(value);

      if (slots.some(({ endTime, startTime }) => endTime <= startTime))
        addIssue(tValidation("availability.overnight"));
      else if (hasOpeningHoursConflict(value))
        addIssue(tValidation("availability.weeklyInvalid"));
      else if (slots.length > WEEKLY_AVAILABILITY_MAX)
        addIssue(
          tValidation("availability.weeklyMax", {
            max: WEEKLY_AVAILABILITY_MAX,
          }),
        );
    }),
  });
};

export type AvailabilityForm = z.infer<
  ReturnType<typeof useAvailabilityFormSchema>
>;
