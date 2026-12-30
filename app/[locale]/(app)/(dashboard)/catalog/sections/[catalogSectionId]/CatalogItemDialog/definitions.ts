import { useTranslations } from "next-intl";
import * as z from "zod";

import {
  CATALOG_ITEM_DESCRIPTION_MAX_LENGTH,
  DRINK_FACT_FIELDS,
  DRINK_ORIGIN_FIELDS,
} from "@/constants/catalog";

import {
  catalogMediaDtoTypeValues,
  cupSizeValues,
  servingTemperatureLevelValues,
  servingTemperatureValues,
  spiceLevelValues,
  sweetnessLevelValues,
  sweetnessValues,
} from "@/types/api";

import {
  refineRequiredLocalizedText,
  refineOptionalLocalizedText,
} from "@/utils/locale";

export const useCatalogItemFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z
    .object({
      catalogSectionId: z.string(),
      media: z.array(
        z.object({
          type: z.enum(catalogMediaDtoTypeValues),
          image: z.string(),
          url: z.string().nullable(),
        }),
      ),
      name: z
        .record(z.string(), z.string().trim())
        .superRefine(
          refineRequiredLocalizedText(tValidation("localizedText.required")),
        ),
      description: z
        .record(
          z.string(),
          z
            .string()
            .trim()
            .max(CATALOG_ITEM_DESCRIPTION_MAX_LENGTH, {
              error: tValidation("localizedText.maxLength", {
                max: CATALOG_ITEM_DESCRIPTION_MAX_LENGTH,
              }),
            }),
        )
        .optional()
        .superRefine(
          refineOptionalLocalizedText(
            tValidation("localizedText.completeOrEmpty"),
          ),
        ),
      servingTemperatures: z.array(z.enum(servingTemperatureValues)),
      recommendedServingTemperatureLevel: z
        .enum(servingTemperatureLevelValues)
        .nullable(),
      sweetness: z.enum(sweetnessValues),
      fixedSweetnessLevel: z.enum(sweetnessLevelValues).nullable(),
      recommendedSweetnessLevel: z.enum(sweetnessLevelValues).nullable(),
      recommendedSpiceLevel: z.enum(spiceLevelValues).nullable(),
      fixedSpiceLevel: z.enum(spiceLevelValues).nullable(),
      drinkFacts: z.record(
        z.enum(cupSizeValues),
        z.record(z.enum(DRINK_FACT_FIELDS), z.string()),
      ),
      ingredientOrigins: z.record(
        z.enum(DRINK_ORIGIN_FIELDS),
        z.array(z.string()),
      ),
      suggestedPrice: z.string().trim(),
      discontinued: z.boolean(),
      modifierGroupIds: z.array(z.string()),
      excludedModifierIds: z.array(z.string()),
      addOns: z.array(
        z.object({
          catalogItemId: z.string().nullable(),
          catalogSectionId: z.string().nullable(),
          price: z.string().trim(),
        }),
      ),
    })
    .refine(
      ({ fixedSweetnessLevel, sweetness }) =>
        sweetness !== "Fixed" || !!fixedSweetnessLevel,
      {
        message: tValidation("fixedSweetnessLevel.notSelected"),
        path: ["fixedSweetnessLevel"],
      },
    )
    .refine(
      ({ fixedSpiceLevel, recommendedSpiceLevel }) =>
        !fixedSpiceLevel || !recommendedSpiceLevel,
      {
        message: tValidation("spiceLevel.bothSelected"),
        path: ["fixedSpiceLevel"],
      },
    );
};

export type CatalogItemForm = z.infer<
  ReturnType<typeof useCatalogItemFormSchema>
>;
