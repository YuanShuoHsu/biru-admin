import { useTranslations } from "next-intl";
import * as z from "zod";

export const useSwapFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z.object({
    counterpartShiftId: z
      .string()
      .min(1, { error: tValidation("counterpartShift.required") }),
    reason: z
      .string()
      .trim()
      .min(1, { error: tValidation("reason.required") }),
  });
};

export type SwapForm = z.infer<ReturnType<typeof useSwapFormSchema>>;
