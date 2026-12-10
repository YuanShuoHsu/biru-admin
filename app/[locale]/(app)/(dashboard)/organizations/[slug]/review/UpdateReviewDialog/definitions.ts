import { useTranslations } from "next-intl";
import * as z from "zod";

const GOOGLE_REVIEW_URL_MAX_LENGTH = 2048;

export const useReviewFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z.object({
    googleReviewUrl: z
      .string()
      .trim()
      .max(GOOGLE_REVIEW_URL_MAX_LENGTH, {
        error: tValidation("googleReviewUrl.maxLength", {
          max: GOOGLE_REVIEW_URL_MAX_LENGTH,
        }),
      })
      .refine(
        (value) =>
          !value ||
          z
            .url({ hostname: z.regexes.domain, protocol: /^https$/ })
            .safeParse(value).success,
        { error: tValidation("googleReviewUrl.invalid") },
      ),
  });
};

export type UpdateReviewForm = z.infer<ReturnType<typeof useReviewFormSchema>>;
