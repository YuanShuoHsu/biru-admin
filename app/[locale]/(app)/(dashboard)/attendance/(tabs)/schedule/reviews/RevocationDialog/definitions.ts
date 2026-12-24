import { useTranslations } from "next-intl";
import * as z from "zod";

export const useRevocationFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z.object({
    reason: z
      .string()
      .trim()
      .min(1, { error: tValidation("revocationReason.required") }),
  });
};

export type RevocationForm = z.infer<
  ReturnType<typeof useRevocationFormSchema>
>;
