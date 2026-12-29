import { useTranslations } from "next-intl";
import * as z from "zod";

import { routing } from "@/i18n/routing";

import { catalogMediaDtoTypeValues } from "@/types/api";

const BANNER_URL_PATTERN = /^(?:\/(?![/\\])|https:\/\/[^\s\\/])[^\s\\]*$/i;
const LOCALE_PREFIX_PATTERN = new RegExp(
  `^/(?:${routing.locales.join("|")})(?:[/?#]|$)`,
  "i",
);

export const useBannerFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z
    .object({
      alt: z.record(
        z.string(),
        z
          .string()
          .trim()
          .max(160, {
            error: tValidation("localizedText.maxLength", { max: 160 }),
          }),
      ),
      endsAt: z
        .string()
        .refine((value) => !value || !Number.isNaN(Date.parse(value)), {
          error: tValidation("dateTime.invalid"),
        }),
      isActive: z.boolean(),
      media: z
        .array(
          z.object({
            type: z.enum(catalogMediaDtoTypeValues),
            image: z.string(),
            url: z.string().nullable(),
          }),
        )
        .min(1, { error: tValidation("image.notSelected") }),
      startsAt: z
        .string()
        .refine((value) => !value || !Number.isNaN(Date.parse(value)), {
          error: tValidation("dateTime.invalid"),
        }),
      url: z
        .string()
        .trim()
        .refine((value) => !value || BANNER_URL_PATTERN.test(value), {
          error: tValidation("url.invalid"),
        })
        .refine((value) => !LOCALE_PREFIX_PATTERN.test(value), {
          error: tValidation("url.localePrefix"),
        }),
    })
    .refine(
      ({ endsAt, startsAt }) =>
        !startsAt || !endsAt || !(new Date(endsAt) <= new Date(startsAt)),
      { error: tValidation("endsAt.afterStartsAt"), path: ["endsAt"] },
    );
};

export type BannerForm = z.infer<ReturnType<typeof useBannerFormSchema>>;
