import { useTranslations } from "next-intl";
import * as z from "zod";

import { couponDiscountTypeValues } from "@/types/api";

import { refineRequiredLocalizedText } from "@/utils/locale";
import {
  hasIncompleteOpeningHours,
  hasOpeningHoursConflict,
} from "@/utils/openingHours";

export const DISCOUNT_AMOUNT_MAX = 99999;
export const DISCOUNT_PERCENTAGE_MAX = 100;

export const usePromotionFormSchema = () => {
  const tPromotions = useTranslations("promotions");
  const tValidation = useTranslations("validation");

  const dateTime = z
    .string()
    .refine((value) => !value || !Number.isNaN(Date.parse(value)), {
      error: tValidation("dateTime.invalid"),
    });

  return z
    .object({
      applicableOrganizationIds: z.array(z.string()),
      availableHours: z
        .string()
        .refine((value) => !hasIncompleteOpeningHours(value))
        .refine((value) => !hasOpeningHoursConflict(value)),
      catalogItemIds: z.array(z.string()),
      catalogSectionIds: z.array(z.string()),
      discountType: z.enum(couponDiscountTypeValues),
      discountValue: z
        .number({ error: tPromotions("discountValue.required") })
        .positive({ error: tPromotions("discountValue.required") }),
      isActive: z.boolean(),
      isMemberOnly: z.boolean(),
      name: z
        .record(z.string(), z.string().trim())
        .superRefine(
          refineRequiredLocalizedText(tValidation("localizedText.required")),
        ),
      validFrom: dateTime,
      validThrough: dateTime,
    })
    .superRefine((data, ctx) => {
      if (
        data.discountType === "percentage" &&
        data.discountValue > DISCOUNT_PERCENTAGE_MAX
      )
        ctx.addIssue({
          code: "custom",
          message: tPromotions("discountValue.tooHigh"),
          path: ["discountValue"],
        });

      if (
        data.discountType === "fixed" &&
        !Number.isInteger(data.discountValue)
      )
        ctx.addIssue({
          code: "custom",
          message: tValidation("number.integer"),
          path: ["discountValue"],
        });

      if (
        data.validFrom &&
        data.validThrough &&
        new Date(data.validThrough) <= new Date(data.validFrom)
      )
        ctx.addIssue({
          code: "custom",
          message: tValidation("endsAt.afterStartsAt"),
          path: ["validThrough"],
        });

      if (!data.catalogItemIds.length && !data.catalogSectionIds.length)
        for (const field of ["catalogSectionIds", "catalogItemIds"])
          ctx.addIssue({
            code: "custom",
            message: tPromotions("targets.required"),
            path: [field],
          });
    });
};

export type PromotionForm = z.infer<ReturnType<typeof usePromotionFormSchema>>;
