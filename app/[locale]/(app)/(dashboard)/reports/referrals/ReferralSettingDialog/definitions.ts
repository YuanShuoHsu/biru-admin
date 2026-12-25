import { useTranslations } from "next-intl";
import * as z from "zod";

import { usePrizeSchema } from "../../PrizeFields/definitions";

export const MONTHLY_REWARD_LIMIT_MAX = 1000;

export const useReferralSettingFormSchema = () => {
  const tValidation = useTranslations("validation");

  const { checkPrize, integer, prizeShape } = usePrizeSchema();

  return z.object({
    isEnabled: z.boolean(),
    monthlyRewardLimit: integer(1, MONTHLY_REWARD_LIMIT_MAX),
    referredCouponId: z
      .string()
      .min(1, { error: tValidation("couponId.required") }),
    reward: z.object(prizeShape).superRefine(checkPrize),
  });
};

export type ReferralSettingForm = z.infer<
  ReturnType<typeof useReferralSettingFormSchema>
>;
