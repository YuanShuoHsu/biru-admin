import { useTranslations } from "next-intl";
import * as z from "zod";

export const useOpeningFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z.object({
    comingSoon: z.boolean(),
    openingDate: z
      .string()
      .refine((value) => !value || !Number.isNaN(Date.parse(value)), {
        error: tValidation("dateTime.invalid"),
      }),
  });
};

export type OpeningForm = z.infer<ReturnType<typeof useOpeningFormSchema>>;
