import { useTranslations } from "next-intl";
import * as z from "zod";

export const useIngredientBatchFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z.object({
    expiresOn: z
      .string()
      .refine((value) => !value || !Number.isNaN(Date.parse(value)), {
        error: tValidation("dateTime.invalid"),
      }),
    note: z
      .string()
      .trim()
      .max(500, { error: tValidation("inventoryNote.maxLength") }),
    quantity: z
      .string()
      .trim()
      .refine((value) => Number(value) > 0, {
        error: tValidation("quantity.required"),
      }),
  });
};

export type IngredientBatchForm = z.infer<
  ReturnType<typeof useIngredientBatchFormSchema>
>;
