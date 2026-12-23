import { useTranslations } from "next-intl";
import * as z from "zod";

import { refineRequiredLocalizedText } from "@/utils/locale";

export const QUANTITY_MAX = 100;
export const UNIT_PRICE_MAX = 99999;

export const usePrepaidPlanFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z.object({
    catalogItemId: z
      .string()
      .min(1, { error: tValidation("menuItemId.notSelected") }),
    giftQuantity: z
      .number({ error: tValidation("quantity.required") })
      .int()
      .min(0)
      .max(QUANTITY_MAX),
    isActive: z.boolean(),
    name: z
      .record(z.string(), z.string().trim())
      .superRefine(
        refineRequiredLocalizedText(tValidation("localizedText.required")),
      ),
    paidQuantity: z
      .number({ error: tValidation("quantity.required") })
      .int()
      .min(1)
      .max(QUANTITY_MAX),
    unitPrice: z
      .number({ error: tValidation("price.required") })
      .int()
      .min(1, { error: tValidation("price.required") })
      .max(UNIT_PRICE_MAX),
  });
};

export type PrepaidPlanForm = z.infer<
  ReturnType<typeof usePrepaidPlanFormSchema>
>;
