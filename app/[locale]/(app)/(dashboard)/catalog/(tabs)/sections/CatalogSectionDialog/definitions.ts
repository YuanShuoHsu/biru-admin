import { useTranslations } from "next-intl";
import * as z from "zod";

import { staffBenefitValues } from "@/types/api";

import {
  refineRequiredLocalizedText,
  refineOptionalLocalizedText,
} from "@/utils/locale";

export const useCatalogSectionFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z.object({
    parentCatalogSectionId: z.string().nullable(),
    staffBenefit: z.enum(staffBenefitValues).nullable(),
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
          .max(160, {
            error: tValidation("description.maxLength"),
          }),
      )
      .optional()
      .superRefine(
        refineOptionalLocalizedText(
          tValidation("localizedText.completeOrEmpty"),
        ),
      ),
  });
};

export type CatalogSectionForm = z.infer<
  ReturnType<typeof useCatalogSectionFormSchema>
>;
