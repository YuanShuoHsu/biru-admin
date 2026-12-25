import { useTranslations } from "next-intl";
import * as z from "zod";

import { customerRewardTypeValues } from "@/types/api";

export const POINTS_MAX = 10000;

const prizeShape = {
  couponId: z.string(),
  points: z.number().nullable(),
  type: z.enum(customerRewardTypeValues),
};

export type PrizeValues = z.infer<z.ZodObject<typeof prizeShape>>;

export const usePrizeSchema = () => {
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

  const checkPrize = (
    { couponId, points, type }: PrizeValues,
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

  return { checkPrize, integer, prizeShape };
};
