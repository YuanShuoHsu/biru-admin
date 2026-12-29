import { useTranslations } from "next-intl";
import * as z from "zod";

import { supplierPaymentMethodValues } from "@/types/api";

export const PAY_SUPPLIER_BILL_FORM_ID = "pay-supplier-bill-form";

export const usePaySupplierBillFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z.object({
    paidOn: z.string().refine((value) => !Number.isNaN(Date.parse(value)), {
      error: tValidation("dateTime.invalid"),
    }),
    paymentMethod: z.enum(supplierPaymentMethodValues),
  });
};

export type PaySupplierBillForm = z.infer<
  ReturnType<typeof usePaySupplierBillFormSchema>
>;
