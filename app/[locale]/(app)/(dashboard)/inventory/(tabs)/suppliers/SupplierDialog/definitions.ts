import { useTranslations } from "next-intl";
import * as z from "zod";

import {
  SUPPLIER_LEAD_DAYS_MAX,
  SUPPLIER_PAYMENT_TERM_DAYS_MAX,
} from "@/constants/inventory";

import { paymentTermsValues } from "@/types/api";

import {
  BUSINESS_NUMBER_PATTERN,
  isValidBusinessNumber,
} from "@/utils/businessNumber";

export const hasPaymentTermDays = (
  paymentTerms: string,
): paymentTerms is "monthEnd" | "netDays" =>
  paymentTerms === "monthEnd" || paymentTerms === "netDays";

export const useSupplierFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z
    .object({
      email: z
        .string()
        .trim()
        .refine((value) => !value || z.email().safeParse(value).success, {
          error: tValidation("email.invalid"),
        })
        .optional(),
      ingredientIds: z.array(z.string()),
      leadDays: z
        .string()
        .refine((value) => !value || Number.isInteger(Number(value)), {
          error: tValidation("number.integer"),
        })
        .refine((value) => !value || Number(value) >= 0, {
          error: tValidation("number.min", { min: 0 }),
        })
        .refine((value) => !value || Number(value) <= SUPPLIER_LEAD_DAYS_MAX, {
          error: tValidation("number.max", { max: SUPPLIER_LEAD_DAYS_MAX }),
        }),
      name: z
        .string()
        .trim()
        .min(1, {
          error: tValidation("supplierName.required"),
        }),
      note: z
        .string()
        .trim()
        .max(500, { error: tValidation("inventoryNote.maxLength") })
        .optional(),
      paymentTermDays: z.string(),
      paymentTerms: z.enum(["", ...paymentTermsValues]),
      taxId: z
        .string()
        .trim()
        .refine((value) => !value || BUSINESS_NUMBER_PATTERN.test(value), {
          abort: true,
          error: tValidation("businessNumber.invalid"),
        })
        .refine((value) => !value || isValidBusinessNumber(value), {
          error: tValidation("businessNumber.checksum"),
        }),
      telephone: z.string().trim().optional(),
      uniformInvoice: z.boolean(),
      url: z
        .string()
        .trim()
        .refine(
          (value) =>
            !value || z.url({ protocol: /^https?$/ }).safeParse(value).success,
          { error: tValidation("url.invalid") },
        )
        .optional(),
    })
    .superRefine(({ paymentTermDays, paymentTerms }, context) => {
      if (!hasPaymentTermDays(paymentTerms)) return;

      const days = Number(paymentTermDays);
      const message = !paymentTermDays
        ? tValidation("supplier.paymentTermDays.required")
        : !Number.isInteger(days)
          ? tValidation("number.integer")
          : days < 0
            ? tValidation("number.min", { min: 0 })
            : days > SUPPLIER_PAYMENT_TERM_DAYS_MAX
              ? tValidation("number.max", {
                  max: SUPPLIER_PAYMENT_TERM_DAYS_MAX,
                })
              : undefined;

      if (message)
        context.addIssue({
          code: "custom",
          message,
          path: ["paymentTermDays"],
        });
    });
};

export type SupplierForm = z.infer<ReturnType<typeof useSupplierFormSchema>>;
