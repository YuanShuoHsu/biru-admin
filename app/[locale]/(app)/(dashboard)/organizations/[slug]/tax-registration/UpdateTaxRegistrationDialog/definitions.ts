import { useTranslations } from "next-intl";
import * as z from "zod";

import {
  BUSINESS_NUMBER_PATTERN,
  isValidBusinessNumber,
} from "@/utils/businessNumber";

export const DATE_FIELDS = [
  "taxSuspendedFrom",
  "taxResumedOn",
  "taxDeregisteredOn",
] as const;

export const useTaxRegistrationFormSchema = () => {
  const tValidation = useTranslations("validation");

  const date = z
    .string()
    .refine((value) => !value || !Number.isNaN(Date.parse(value)), {
      error: tValidation("dateTime.invalid"),
    });

  return z.object({
    taxDeregisteredOn: date,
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
    taxResumedOn: date,
    taxSuspendedFrom: date,
  });
};

export type TaxRegistrationForm = z.infer<
  ReturnType<typeof useTaxRegistrationFormSchema>
>;
