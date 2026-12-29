import { useTranslations } from "next-intl";
import * as z from "zod";

import { partnerPayeeTypeValues } from "@/types/api";

export const usePartnerFormSchema = () => {
  const tPartners = useTranslations("partners");

  const text = (max: number) =>
    z
      .string()
      .trim()
      .max(max, { error: tPartners("maxLength", { max }) });

  return z.object({
    commissionPlanId: z
      .string()
      .min(1, { error: tPartners("list.commissionPlan.required") }),
    contact: text(500),
    isHealthSupplementExempt: z.boolean(),
    name: text(100).min(1, { error: tPartners("name.required") }),
    note: text(2000),
    payeeType: z.enum(partnerPayeeTypeValues),
  });
};

export type PartnerForm = z.infer<ReturnType<typeof usePartnerFormSchema>>;
