import { type CountryCode, isValidPhoneNumber } from "libphonenumber-js";
import { useTranslations } from "next-intl";
import * as z from "zod";

import { staffWaitlistTicketDtoLangValues } from "@/types/api";

export const useWaitlistTicketFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z
    .object({
      countryCode: z
        .string()
        .min(1, { error: tValidation("countryCode.notSelected") }),
      email: z.union([
        z.literal(""),
        z.email({ error: tValidation("email.invalid") }),
      ]),
      lang: z.enum(staffWaitlistTicketDtoLangValues),
      name: z
        .string()
        .trim()
        .min(1, { error: tValidation("name.required") })
        .max(50, { error: tValidation("name.maxLength") }),
      partySize: z
        .string()
        .min(1, { error: tValidation("partySize.notSelected") }),
      telephone: z
        .string()
        .trim()
        .min(1, { error: tValidation("telephone.required") }),
    })
    .superRefine((data, ctx) => {
      if (
        data.telephone &&
        !isValidPhoneNumber(data.telephone, data.countryCode as CountryCode)
      )
        ctx.addIssue({
          code: "custom",
          message: tValidation("telephone.invalid"),
          path: ["telephone"],
        });
    });
};

export type WaitlistTicketForm = z.infer<
  ReturnType<typeof useWaitlistTicketFormSchema>
>;
