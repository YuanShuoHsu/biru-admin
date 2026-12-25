import { useTranslations } from "next-intl";
import * as z from "zod";

import { tabletPurposeValues } from "@/types/api";

export const useTabletFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z.object({
    code: z
      .string()
      .trim()
      .min(1, { error: tValidation("tabletCode.required") })
      .max(32, { error: tValidation("tabletCode.maxLength") }),
    name: z
      .string()
      .trim()
      .min(1, { error: tValidation("tabletName.required") })
      .max(50, { error: tValidation("tabletName.maxLength") }),
    purpose: z.enum(tabletPurposeValues),
  });
};

export type TabletForm = z.infer<ReturnType<typeof useTabletFormSchema>>;
