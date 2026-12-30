import { useTranslations } from "next-intl";
import * as z from "zod";

import {
  DINING_RULES_DESCRIPTION_MAX_LENGTH,
  DINING_RULES_NAME_MAX_LENGTH,
  EXTRA_DINING_RULES_MAX_LENGTH,
  localizedTextSchema,
} from "@/utils/diningRules";
import {
  refineOptionalLocalizedText,
  refineRequiredLocalizedText,
} from "@/utils/locale";

export const diningRulesSourceValues = ["brand", "own"] as const;

export type DiningRulesSource = (typeof diningRulesSourceValues)[number];

export const useUpdateMenuFormSchema = () => {
  const tValidation = useTranslations("validation");

  const text = (max: number) =>
    localizedTextSchema(max, tValidation("localizedText.maxLength", { max }));
  const required = refineRequiredLocalizedText(
    tValidation("localizedText.required"),
  );

  const description = text(DINING_RULES_DESCRIPTION_MAX_LENGTH);
  const name = text(DINING_RULES_NAME_MAX_LENGTH);

  return z.discriminatedUnion("source", [
    z.object({
      description: z.record(z.string(), z.string()),
      extraDiningRules: text(EXTRA_DINING_RULES_MAX_LENGTH).superRefine(
        refineOptionalLocalizedText(tValidation("localizedText.required")),
      ),
      name: z.record(z.string(), z.string()),
      source: z.literal("brand"),
    }),
    z.object({
      description: description.superRefine(required),
      extraDiningRules: z.record(z.string(), z.string()),
      name: name.superRefine(required),
      source: z.literal("own"),
    }),
  ]);
};

export type UpdateMenuForm = z.infer<
  ReturnType<typeof useUpdateMenuFormSchema>
>;
