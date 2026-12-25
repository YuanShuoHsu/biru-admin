import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useTranslations } from "next-intl";
import * as z from "zod";

import { PLATFORM_TIMEZONE } from "@/constants/timezone";

import {
  DAYS,
  formatDays,
  hasIncompleteOpeningHours,
  hasOpeningHoursConflict,
  parseOpeningHours,
} from "@/utils/openingHours";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

const getMisplacedDays = (
  openingHours: string,
  validFrom: string,
  validThrough: string,
) => {
  const from = dayjs(validFrom);
  const dayCount = dayjs(validThrough).diff(from, "day") + 1;
  if (!(dayCount > 0 && dayCount < DAYS.length)) return [];

  const daysInRange = Array.from(
    { length: dayCount },
    (_, index) => DAYS[(from.add(index, "day").day() + 6) % 7],
  );
  const selectedDays = parseOpeningHours(openingHours).flatMap(
    ({ days }) => days,
  );
  if (daysInRange.every((day) => selectedDays.includes(day))) return [];

  return DAYS.filter(
    (day) => selectedDays.includes(day) && !daysInRange.includes(day),
  );
};

export const useSpecialHoursFormSchema = (originalValidFrom?: string) => {
  const tCommon = useTranslations("common");
  const tValidation = useTranslations("validation");

  return z
    .object({
      closed: z.boolean(),
      note: z
        .string()
        .trim()
        .max(50, { error: tValidation("note.maxLength") }),
      openingHours: z.string().trim(),
      validFrom: z
        .string()
        .min(1, { error: tValidation("validFrom.required") }),
      validThrough: z
        .string()
        .min(1, { error: tValidation("validThrough.required") }),
    })
    .superRefine(({ closed, openingHours, validFrom, validThrough }, ctx) => {
      if (validThrough && validFrom && validThrough < validFrom)
        ctx.addIssue({
          code: "custom",
          message: tValidation("validFrom.order"),
          path: ["validThrough"],
        });
      else if (
        validThrough &&
        validFrom !== originalValidFrom &&
        validThrough < dayjs().tz(PLATFORM_TIMEZONE).format("YYYY-MM-DD")
      )
        ctx.addIssue({
          code: "custom",
          message: tValidation("validThrough.ended"),
          path: ["validThrough"],
        });

      if (closed) return;

      if (!openingHours)
        ctx.addIssue({
          code: "custom",
          message: tValidation("openingHours.required"),
          path: ["openingHours"],
        });
      else if (
        hasIncompleteOpeningHours(openingHours) ||
        hasOpeningHoursConflict(openingHours)
      )
        ctx.addIssue({
          code: "custom",
          message: tValidation("availability.weeklyInvalid"),
          path: ["openingHours"],
        });
      else {
        const misplacedDays = getMisplacedDays(
          openingHours,
          validFrom,
          validThrough,
        );

        if (misplacedDays.length > 0)
          ctx.addIssue({
            code: "custom",
            message: tValidation("openingHours.outsideRange", {
              days: formatDays(misplacedDays, {
                delimiter: tCommon("delimiter"),
                formatDay: (day) => tCommon(`location.openingHours.${day}`),
                rangeSeparator: tCommon("location.openingHours.rangeSeparator"),
              }),
            }),
            path: ["openingHours"],
          });
      }
    });
};

export type SpecialHoursForm = z.infer<
  ReturnType<typeof useSpecialHoursFormSchema>
>;
