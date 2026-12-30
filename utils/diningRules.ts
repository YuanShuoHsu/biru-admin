import { useTranslations } from "next-intl";
import * as z from "zod";

import { routing } from "@/i18n/routing";

import type { LocalizedText } from "@/types/locale";

import { parseDiningRules } from "@/utils/diningRulesText";
import {
  refineOptionalLocalizedText,
  refineRequiredLocalizedText,
  toLocalizedFormValue,
} from "@/utils/locale";

export const EXTRA_DINING_RULES_MAX_LENGTH = 500;

const DESCRIPTION_MAX_LENGTH = 2000;
const NAME_MAX_LENGTH = 100;

export const localizedTextSchema = (max: number, message: string) =>
  z.record(z.string(), z.string().trim().max(max, { error: message }));

const localizedText = z.record(z.string(), z.string());

export const diningRulesFieldsSchema = z.object({
  details: localizedText,
  highlights: localizedText,
  name: localizedText,
  tags: localizedText,
});

export type DiningRulesFieldsForm = z.infer<typeof diningRulesFieldsSchema>;

type DescriptionFields = Omit<DiningRulesFieldsForm, "name">;

export const composeDiningRules = (
  { details, highlights, tags }: DescriptionFields,
  lang: string,
) => {
  const tagsLine = (tags[lang] ?? "")
    .split(/\s+/)
    .map((tag) => tag.replace(/^[#＃]+/, ""))
    .filter(Boolean)
    .map((tag) => `#${tag}`)
    .join(" ");
  const intro = [
    tagsLine,
    (highlights[lang] ?? "").trim().replace(/\n\s*\n/g, "\n"),
  ]
    .filter(Boolean)
    .join("\n");

  return [intro, (details[lang] ?? "").trim()].filter(Boolean).join("\n\n");
};

export const toDiningRulesDescription = (
  fields: DescriptionFields,
): LocalizedText =>
  Object.fromEntries(
    routing.locales.map((lang) => [lang, composeDiningRules(fields, lang)]),
  );

export const toDiningRulesFields = ({
  description,
  name,
}: {
  description: LocalizedText | null;
  name: LocalizedText;
}): DiningRulesFieldsForm => {
  const text = toLocalizedFormValue(description);
  const mapField = (
    select: (parsed: ReturnType<typeof parseDiningRules>) => string,
  ) =>
    Object.fromEntries(
      routing.locales.map((lang) => [
        lang,
        select(parseDiningRules(text[lang] ?? "")),
      ]),
    );

  return {
    details: mapField(({ details }) => details),
    highlights: mapField(({ highlights }) => highlights),
    name: toLocalizedFormValue(name),
    tags: mapField(({ tags }) => tags.join(" ")),
  };
};

export const useDiningRulesFieldsSchema = () => {
  const tValidation = useTranslations("validation");

  const requiredMessage = tValidation("localizedText.required");
  const optional = localizedText.superRefine(
    refineOptionalLocalizedText(tValidation("localizedText.completeOrEmpty")),
  );

  return z
    .object({
      details: optional,
      highlights: optional,
      name: localizedTextSchema(
        NAME_MAX_LENGTH,
        tValidation("localizedText.maxLength", { max: NAME_MAX_LENGTH }),
      ).superRefine(refineRequiredLocalizedText(requiredMessage)),
      tags: optional,
    })
    .superRefine((fields, ctx) =>
      routing.locales.forEach((lang) => {
        const { length } = composeDiningRules(fields, lang);

        if (!length)
          ctx.addIssue({
            code: "custom",
            message: requiredMessage,
            path: ["highlights", lang],
          });
        if (length > DESCRIPTION_MAX_LENGTH)
          ctx.addIssue({
            code: "custom",
            message: tValidation("localizedText.maxLength", {
              max: DESCRIPTION_MAX_LENGTH,
            }),
            path: ["details", lang],
          });
      }),
    );
};
