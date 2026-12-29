import { useTranslations } from "next-intl";
import * as z from "zod";

import {
  storeToday,
  toStoreDate,
} from "@/app/[locale]/(app)/(dashboard)/reports/definitions";

export const usePaymentFormSchema = () => {
  const tPartners = useTranslations("partners");

  return z.object({
    paidOn: z
      .string()
      .min(1, { error: tPartners("settlements.paidOn.required"), abort: true })
      .refine(
        (value) =>
          toStoreDate(value).isValid() &&
          !toStoreDate(value).isAfter(storeToday()),
        { error: tPartners("settlements.paidOn.invalid") },
      ),
  });
};

export type PaymentForm = z.infer<ReturnType<typeof usePaymentFormSchema>>;
