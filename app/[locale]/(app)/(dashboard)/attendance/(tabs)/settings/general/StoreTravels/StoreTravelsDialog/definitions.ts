import { useTranslations } from "next-intl";
import * as z from "zod";

import { STORE_TRAVEL_MINUTES_MAX } from "@/constants/attendance";

export const useStoreTravelsFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z.object({
    storeTravels: z.array(
      z.object({
        minutes: z
          .number()
          .int({ error: tValidation("number.integer") })
          .min(0, { error: tValidation("number.min", { min: 0 }) })
          .max(STORE_TRAVEL_MINUTES_MAX, {
            error: tValidation("number.max", { max: STORE_TRAVEL_MINUTES_MAX }),
          })
          .nullable(),
        organizationId: z.string(),
      }),
    ),
  });
};

export type StoreTravelsForm = z.infer<
  ReturnType<typeof useStoreTravelsFormSchema>
>;
