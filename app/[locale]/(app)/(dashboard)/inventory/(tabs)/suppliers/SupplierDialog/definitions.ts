import { useTranslations } from "next-intl";
import * as z from "zod";

import { SUPPLIER_LEAD_DAYS_MAX } from "@/constants/inventory";

export const useSupplierFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z.object({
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
  });
};

export type SupplierForm = z.infer<ReturnType<typeof useSupplierFormSchema>>;
