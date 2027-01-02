import { useTranslations } from "next-intl";
import * as z from "zod";

import { staffRefundReasonCodeValues } from "@/types/api";

export const usePrepaidRefundFormSchema = ({
  hasSeveralSets,
  requiresBuyerConsent,
}: {
  hasSeveralSets: boolean;
  requiresBuyerConsent: boolean;
}) => {
  const tValidation = useTranslations("validation");

  return z
    .object({
      buyerConsented: z
        .boolean()
        .refine((buyerConsented) => !requiresBuyerConsent || buyerConsented, {
          error: tValidation("buyerConsented.required"),
        }),
      reason: z.string().trim(),
      setNumbers: z
        .array(z.string())
        .refine((setNumbers) => !hasSeveralSets || setNumbers.length > 0, {
          error: tValidation("prepaidSets.notSelected"),
        }),
      reasonCode: z.string().pipe(
        z.enum(staffRefundReasonCodeValues, {
          error: tValidation("refundReasonCode.notSelected"),
        }),
      ),
    })
    .refine(({ reason, reasonCode }) => reasonCode !== "other" || !!reason, {
      error: tValidation("refundReason.required"),
      path: ["reason"],
    });
};

export type PrepaidRefundFormInput = z.input<
  ReturnType<typeof usePrepaidRefundFormSchema>
>;

export type PrepaidRefundFormOutput = z.output<
  ReturnType<typeof usePrepaidRefundFormSchema>
>;
