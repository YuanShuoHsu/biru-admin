import { useTranslations } from "next-intl";
import * as z from "zod";

import { MAX_COMBINED_TABLES } from "@/constants/diningTables";

export const useDiningTableCombinationFormSchema = () => {
  const tValidation = useTranslations("validation");

  const error = tValidation("tableNumbers.combination", {
    max: MAX_COMBINED_TABLES,
  });

  return z.object({
    tableNumbers: z
      .array(z.number())
      .min(2, { error })
      .max(MAX_COMBINED_TABLES, { error }),
  });
};

export type DiningTableCombinationForm = z.infer<
  ReturnType<typeof useDiningTableCombinationFormSchema>
>;
