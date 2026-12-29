import { useTranslations } from "next-intl";
import * as z from "zod";

import { partnerCommissionTypeValues } from "@/types/api";

export const COMMISSION_VALUE_MAX = 99999;
export const NAME_MAX_LENGTH = 100;

export const usePartnerCommissionPlanFormSchema = () => {
  const tPartners = useTranslations("partners");
  const tValidation = useTranslations("validation");

  return z
    .object({
      commissionType: z.enum(partnerCommissionTypeValues),
      commissionValue: z
        .number({ error: tPartners("plans.commissionValue.required") })
        .min(0)
        .max(COMMISSION_VALUE_MAX),
      name: z
        .string()
        .trim()
        .min(1, { error: tPartners("name.required") })
        .max(NAME_MAX_LENGTH, {
          error: tPartners("maxLength", { max: NAME_MAX_LENGTH }),
        }),
      newCustomerCommissionValue: z
        .number()
        .min(0)
        .max(COMMISSION_VALUE_MAX)
        .optional(),
    })
    .superRefine((values, ctx) => {
      for (const field of [
        "commissionValue",
        "newCustomerCommissionValue",
      ] as const) {
        const value = values[field] ?? 0;

        if (values.commissionType === "percentage" && value > 100)
          ctx.addIssue({
            code: "custom",
            message: tPartners("plans.commissionValue.tooHigh"),
            path: [field],
          });
        if (values.commissionType === "fixed" && !Number.isInteger(value))
          ctx.addIssue({
            code: "custom",
            message: tValidation("number.integer"),
            path: [field],
          });
      }
    });
};

export type PartnerCommissionPlanForm = z.infer<
  ReturnType<typeof usePartnerCommissionPlanFormSchema>
>;
