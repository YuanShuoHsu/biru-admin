import { useTranslations } from "next-intl";
import * as z from "zod";

import {
  diningRulesFieldsSchema,
  EXTRA_DINING_RULES_MAX_LENGTH,
  localizedTextSchema,
  useDiningRulesFieldsSchema,
} from "@/utils/diningRules";
import { refineOptionalLocalizedText } from "@/utils/locale";

export const diningRulesSourceValues = ["brand", "own"] as const;

export type DiningRulesSource = (typeof diningRulesSourceValues)[number];

export const useUpdateMenuFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z.discriminatedUnion("source", [
    z.object({
      extraDiningRules: localizedTextSchema(
        EXTRA_DINING_RULES_MAX_LENGTH,
        tValidation("localizedText.maxLength", {
          max: EXTRA_DINING_RULES_MAX_LENGTH,
        }),
      ).superRefine(
        refineOptionalLocalizedText(tValidation("localizedText.required")),
      ),
      own: diningRulesFieldsSchema,
      source: z.literal("brand"),
    }),
    z.object({
      extraDiningRules: z.record(z.string(), z.string()),
      own: useDiningRulesFieldsSchema(),
      source: z.literal("own"),
    }),
  ]);
};

export type UpdateMenuForm = z.infer<
  ReturnType<typeof useUpdateMenuFormSchema>
>;
