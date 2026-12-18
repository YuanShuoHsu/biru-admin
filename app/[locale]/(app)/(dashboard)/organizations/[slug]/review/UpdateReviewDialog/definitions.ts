import { useTranslations } from "next-intl";
import * as z from "zod";

export const GOOGLE_REVIEW_URL_MAX_LENGTH = 2048;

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
        (value) => {
          if (!value) return true;
          const url = z
            .url({ hostname: z.regexes.domain, protocol: /^https$/ })
            .safeParse(value);
          if (!url.success) return false;
          const { password, username } = new URL(url.data);
          // 後端 @IsUrl 另外拒絕帳密、空白與 <>\；new URL 會默默改寫它們
          return !username && !password && !/[\s<>\\]/.test(value);
        },
        { error: tValidation("googleReviewUrl.invalid") },
      ),
  });
};

export type UpdateReviewForm = z.infer<ReturnType<typeof useReviewFormSchema>>;
