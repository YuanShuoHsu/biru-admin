import { useTranslations } from "next-intl";
import * as z from "zod";

import { refineRequiredLocalizedText } from "@/utils/locale";

export const useRecipeInstructionsFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z.object({
    instructions: z.array(
      z.object({
        text: z
          .record(z.string(), z.string().trim())
          .superRefine(
            refineRequiredLocalizedText(tValidation("localizedText.required")),
          ),
      }),
    ),
  });
};

export type RecipeInstructionsForm = z.infer<
  ReturnType<typeof useRecipeInstructionsFormSchema>
>;
