import { useTranslations } from "next-intl";
import * as z from "zod";

export const useReviewFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z.object({
    googleReviewUrl: z
      .string()
      .trim()
      .refine(
        (value) =>
          !value || z.url({ protocol: /^https$/ }).safeParse(value).success,
        { error: tValidation("googleReviewUrl.invalid") },
      ),
  });
};

export type UpdateReviewForm = z.infer<ReturnType<typeof useReviewFormSchema>>;
