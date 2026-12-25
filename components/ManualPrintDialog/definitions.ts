import { useTranslations } from "next-intl";
import * as z from "zod";

export const MANUAL_PRINT_MAX_COPIES = 10;
const MANUAL_PRINT_MAX_LENGTH = 1000;

export const useManualPrintFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z.object({
    copies: z
      .number({ error: tValidation("manualPrintCopies.required") })
      .int({ error: tValidation("number.integer") })
      .min(1, { error: tValidation("number.min", { min: 1 }) })
      .max(MANUAL_PRINT_MAX_COPIES, {
        error: tValidation("number.max", { max: MANUAL_PRINT_MAX_COPIES }),
      }),
    text: z
      .string()
      .trim()
      .min(1, { error: tValidation("manualPrintText.required") })
      .max(MANUAL_PRINT_MAX_LENGTH, {
        error: tValidation("manualPrintText.maxLength", {
          max: MANUAL_PRINT_MAX_LENGTH,
        }),
      }),
  });
};

export type ManualPrintForm = z.infer<
  ReturnType<typeof useManualPrintFormSchema>
>;
