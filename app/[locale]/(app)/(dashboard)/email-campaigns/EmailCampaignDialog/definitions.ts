import { useTranslations } from "next-intl";
import * as z from "zod";

import { routing } from "@/i18n/routing";

export const MAX_LENGTHS = {
  actionLabel: 40,
  actionPath: 500,
  body: 5000,
  subject: 100,
} as const;

const SITE_PATH_PATTERN = new RegExp(
  `^/(?!/|(?:${routing.locales.join("|")})(?:[/?#]|$))[^\\s\\\\]*$`,
);

export const useEmailCampaignFormSchema = () => {
  const tEmailCampaigns = useTranslations("emailCampaigns");

  const localizedText = z.record(z.string(), z.string().trim());

  return z
    .object({
      actionLabel: localizedText,
      actionPath: z
        .string()
        .trim()
        .refine((value) => !value || SITE_PATH_PATTERN.test(value), {
          error: tEmailCampaigns("actionPath.invalid"),
        }),
      body: localizedText,
      subject: localizedText,
    })
    .superRefine(({ actionLabel, actionPath, body, subject }, ctx) => {
      const hasAction =
        !!actionPath || Object.values(actionLabel).some(Boolean);
      const fields = {
        body,
        subject,
        ...(hasAction && { actionLabel }),
      };

      for (const lang of routing.locales) {
        const missing = Object.entries(fields).filter(
          ([, text]) => !text[lang],
        );
        if (
          lang !== routing.defaultLocale &&
          missing.length === Object.keys(fields).length
        )
          continue;

        for (const [field] of missing)
          ctx.addIssue({
            code: "custom",
            message: tEmailCampaigns("required"),
            path: [field, lang],
          });
      }

      if (hasAction && !actionPath)
        ctx.addIssue({
          code: "custom",
          message: tEmailCampaigns("required"),
          path: ["actionPath"],
        });
    });
};

export type EmailCampaignForm = z.infer<
  ReturnType<typeof useEmailCampaignFormSchema>
>;
