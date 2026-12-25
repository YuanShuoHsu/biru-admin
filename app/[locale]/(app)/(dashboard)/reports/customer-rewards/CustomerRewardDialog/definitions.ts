import { useTranslations } from "next-intl";
import * as z from "zod";

import { usePrizeSchema } from "../../PrizeFields/definitions";

import {
  milestoneRewardInputDtoSerialValues,
  rewardBoardValues,
} from "@/types/api";

export const NOTICE_REMAINING_MAX = 100;
export const RANK_MAX = 100;

export const useCustomerRewardFormSchema = () => {
  const tValidation = useTranslations("validation");

  const { checkPrize, integer, prizeShape } = usePrizeSchema();

  const checkUnique =
    <Reward>(field: string, keyOf: (reward: Reward) => string) =>
    (rewards: Reward[], ctx: z.RefinementCtx) => {
      const keys = rewards.map(keyOf);
      keys.forEach((key, index) => {
        if (keys.indexOf(key) !== index)
          ctx.addIssue({
            code: "custom",
            message: tValidation("customerReward.duplicate"),
            path: [index, field],
          });
      });
    };

  return z.object({
    leaderboardRewards: z
      .array(
        z
          .object({
            ...prizeShape,
            board: z.enum(rewardBoardValues),
            maxRank: integer(1, RANK_MAX),
          })
          .superRefine(checkPrize),
      )
      .superRefine(
        checkUnique("maxRank", ({ board, maxRank }) => `${board}:${maxRank}`),
      ),
    milestoneNoticeRemaining: integer(0, NOTICE_REMAINING_MAX),
    milestoneRewards: z
      .array(
        z
          .object({
            ...prizeShape,
            serial: z.literal([...milestoneRewardInputDtoSerialValues]),
          })
          .superRefine(checkPrize),
      )
      .superRefine(checkUnique("serial", ({ serial }) => String(serial))),
  });
};

export type CustomerRewardForm = z.infer<
  ReturnType<typeof useCustomerRewardFormSchema>
>;
