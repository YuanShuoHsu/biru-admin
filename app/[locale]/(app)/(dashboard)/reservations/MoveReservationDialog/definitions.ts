import { useTranslations } from "next-intl";
import * as z from "zod";

import { MAX_COMBINED_TABLES } from "@/constants/diningTables";

export const useMoveReservationFormSchema = () => {
  const tValidation = useTranslations("validation");

  const error = tValidation("tableNumbers.move", { max: MAX_COMBINED_TABLES });

  return z.object({
    tableNumbers: z
      .array(z.number())
      .min(1, { error })
      .max(MAX_COMBINED_TABLES, { error }),
  });
};

export type MoveReservationForm = z.infer<
  ReturnType<typeof useMoveReservationFormSchema>
>;
