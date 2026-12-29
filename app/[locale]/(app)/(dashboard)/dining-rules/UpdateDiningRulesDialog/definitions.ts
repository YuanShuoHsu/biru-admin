import { useTranslations } from "next-intl";
import * as z from "zod";

import {
  DINING_RULES_DESCRIPTION_MAX_LENGTH,
  DINING_RULES_NAME_MAX_LENGTH,
  localizedTextSchema,
} from "@/utils/diningRules";
import { refineRequiredLocalizedText } from "@/utils/locale";

export const useUpdateDiningRulesFormSchema = () => {
  const tValidation = useTranslations("validation");

  const requiredText = (max: number) =>
    localizedTextSchema(
      max,
      tValidation("localizedText.maxLength", { max }),
    ).superRefine(
      refineRequiredLocalizedText(tValidation("localizedText.required")),
    );

  return z.object({
    description: requiredText(DINING_RULES_DESCRIPTION_MAX_LENGTH),
    name: requiredText(DINING_RULES_NAME_MAX_LENGTH),
  });
};

export type UpdateDiningRulesForm = z.infer<
  ReturnType<typeof useUpdateDiningRulesFormSchema>
>;
