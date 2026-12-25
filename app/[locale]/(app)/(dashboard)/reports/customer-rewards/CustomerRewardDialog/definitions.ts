import { useTranslations } from "next-intl";
import * as z from "zod";

import {
  customerRewardTypeValues,
  leaderboardBoardValues,
  milestoneRewardInputDtoSerialValues,
} from "@/types/api";

export const NOTICE_REMAINING_MAX = 100;
export const POINTS_MAX = 10000;
export const RANK_MAX = 100;

export const useCustomerRewardFormSchema = () => {
  const tValidation = useTranslations("validation");

  const integer = (min: number, max: number) =>
    z
      .number()
      .nullable()
      .refine(
        (value) =>
          value !== null &&
          Number.isInteger(value) &&
          value >= min &&
          value <= max,
        { error: tValidation("number.integerRange", { max, min }) },
      );

  const prize = {
    couponId: z.string(),
    points: z.number().nullable(),
    type: z.enum(customerRewardTypeValues),
  };

  const checkPrize = (
    { couponId, points, type }: z.infer<z.ZodObject<typeof prize>>,
    ctx: z.RefinementCtx,
  ) => {
    if (type === "coupon") {
      if (!couponId)
        ctx.addIssue({
          code: "custom",
          message: tValidation("couponId.required"),
          path: ["couponId"],
        });
    } else if (!integer(1, POINTS_MAX).safeParse(points).success)
      ctx.addIssue({
        code: "custom",
        message: tValidation("number.integerRange", {
          max: POINTS_MAX,
          min: 1,
        }),
        path: ["points"],
      });
  };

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
            ...prize,
            board: z.enum(leaderboardBoardValues),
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
            ...prize,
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
