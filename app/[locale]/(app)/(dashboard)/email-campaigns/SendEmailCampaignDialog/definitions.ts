import { useTranslations } from "next-intl";
import * as z from "zod";

const isUpcoming = (value: string) => Date.parse(value) > Date.now();

export const useSendEmailCampaignFormSchema = (recipients: number) => {
  const tEmailCampaigns = useTranslations("emailCampaigns");
  const tValidation = useTranslations("validation");

  const expected = String(recipients);

  return z.object({
    confirmation: z
      .string()
      .trim()
      .refine((value) => value === expected, {
        error: tValidation("confirmation.mismatch", { expected }),
      }),
    scheduledAt: z
      .string()
      .refine((value) => !value || !Number.isNaN(Date.parse(value)), {
        abort: true,
        error: tValidation("dateTime.invalid"),
      })
      .refine((value) => !value || isUpcoming(value), {
        error: tEmailCampaigns("scheduledInPast"),
      }),
  });
};

export type SendEmailCampaignForm = z.infer<
  ReturnType<typeof useSendEmailCampaignFormSchema>
>;
