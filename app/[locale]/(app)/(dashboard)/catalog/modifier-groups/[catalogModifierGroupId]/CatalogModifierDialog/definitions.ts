import { useTranslations } from "next-intl";
import * as z from "zod";

import {
  cupSealValues,
  cupSizeValues,
  servingTemperatureValues,
  spiceLevelValues,
} from "@/types/api";

import { refineRequiredLocalizedText } from "@/utils/locale";

export const useCatalogModifierFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z.object({
    images: z.array(z.string()),
    displayName: z
      .record(z.string(), z.string().trim())
      .superRefine(
        refineRequiredLocalizedText(tValidation("localizedText.required")),
      ),
    priceAdjustment: z.string().trim(),
    customerProvidedCup: z.boolean(),
    cupSize: z.enum(cupSizeValues).nullable(),
    cupSeal: z.enum(cupSealValues).nullable(),
    spiceLevel: z.enum(spiceLevelValues).nullable(),
    servingTemperatures: z.array(z.enum(servingTemperatureValues)),
    requiresModifierIds: z.array(z.string()),
    excludesModifierIds: z.array(z.string()),
  });
};

export type CatalogModifierForm = z.infer<
  ReturnType<typeof useCatalogModifierFormSchema>
>;
