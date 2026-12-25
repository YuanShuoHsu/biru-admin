import { useTranslations } from "next-intl";
import * as z from "zod";

export const useReleaseFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z.object({
    reason: z
      .string()
      .trim()
      .min(1, { error: tValidation("reason.required") }),
  });
};

export type ReleaseForm = z.infer<ReturnType<typeof useReleaseFormSchema>>;
