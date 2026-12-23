import { useTranslations } from "next-intl";
import * as z from "zod";

import { MAX_ORDER_ITEM_OPTIONS } from "@/constants/menus";

import { refineRequiredLocalizedText } from "@/utils/locale";

const MAX_CHOICES = 100;

export const useComboGroupFormSchema = () => {
  const tValidation = useTranslations("validation");

  const selectionCount = z
    .string()
    .trim()
    .refine((value) => value && Number.isInteger(Number(value)), {
      error: tValidation("number.integer"),
    })
    .refine((value) => Number(value) <= MAX_ORDER_ITEM_OPTIONS, {
      error: tValidation("number.max", { max: MAX_ORDER_ITEM_OPTIONS }),
    });

  return z
    .object({
      displayName: z
        .record(z.string(), z.string().trim())
        .superRefine(
          refineRequiredLocalizedText(tValidation("localizedText.required")),
        ),
      minSelectionCount: selectionCount,
      maxSelectionCount: selectionCount,
      includedPrice: z.string().trim(),
      choices: z
        .array(
          z.object({
            catalogItemId: z.string().nullable(),
            catalogSectionId: z.string().nullable(),
            priceAdjustment: z.string().trim(),
          }),
        )
        .min(1, { error: tValidation("comboChoices.required") })
        .max(MAX_CHOICES, {
          error: tValidation("comboChoices.max", { max: MAX_CHOICES }),
        }),
    })
    .superRefine(({ maxSelectionCount, minSelectionCount }, ctx) => {
      const min = Math.max(1, Number(minSelectionCount));

      if (maxSelectionCount && Number(maxSelectionCount) < min)
        ctx.addIssue({
          code: "custom",
          message: tValidation("number.min", { min }),
          path: ["maxSelectionCount"],
        });
    });
};

export type ComboGroupForm = z.infer<
  ReturnType<typeof useComboGroupFormSchema>
>;
