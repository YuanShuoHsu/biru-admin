import { useTranslations } from "next-intl";
import * as z from "zod";

import { itemAvailabilityValues, orderModeValues } from "@/types/api";

import { refineRequiredLocalizedText } from "@/utils/locale";

export const useUpdateModifierFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z
    .object({
      displayName: z
        .record(z.string(), z.string().trim())
        .superRefine(
          refineRequiredLocalizedText(tValidation("localizedText.required")),
        ),
      priceAdjustment: z
        .string()
        .trim()
        .refine((value) => !value || Number.isInteger(Number(value)), {
          error: tValidation("number.integer"),
        })
        .optional(),
      availability: z.enum(itemAvailabilityValues),
      inventoryLevel: z
        .object({
          value: z
            .string()
            .refine((value) => !value || Number.isInteger(Number(value)), {
              error: tValidation("number.integer"),
            })
            .optional(),
        })
        .optional(),
      dailyLimit: z
        .string()
        .refine((value) => !value || Number.isInteger(Number(value)), {
          error: tValidation("number.integer"),
        })
        .optional(),
      eligibleQuantity: z
        .object({
          maxValue: z
            .string()
            .refine((value) => !value || Number.isInteger(Number(value)), {
              error: tValidation("number.integer"),
            })
            .optional(),
        })
        .optional(),
      availableModes: z
        .array(z.enum(orderModeValues))
        .min(1, { error: tValidation("availableModes.notSelected") }),
    })
    .refine(
      ({ dailyLimit, eligibleQuantity }) =>
        !eligibleQuantity?.maxValue || !!dailyLimit,
      {
        message: tValidation("eligibleQuantityMaxValue.dailyLimitRequired"),
        path: ["eligibleQuantity", "maxValue"],
      },
    )
    .refine(
      ({ dailyLimit, eligibleQuantity }) =>
        !eligibleQuantity?.maxValue ||
        !dailyLimit ||
        Number(eligibleQuantity.maxValue) <= Number(dailyLimit),
      {
        message: tValidation("eligibleQuantityMaxValue.exceedsDailyLimit"),
        path: ["eligibleQuantity", "maxValue"],
      },
    );
};

export type UpdateModifierForm = z.infer<
  ReturnType<typeof useUpdateModifierFormSchema>
>;
