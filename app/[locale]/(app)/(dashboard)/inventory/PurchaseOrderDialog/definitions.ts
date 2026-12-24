import { useTranslations } from "next-intl";
import * as z from "zod";

export const ITEMS_MAX = 200;
export const QUANTITY_MAX = 999999.999;

export const usePurchaseOrderFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z.object({
    items: z
      .array(
        z.object({
          ingredientId: z
            .string()
            .min(1, { error: tValidation("ingredientId.notSelected") }),
          quantity: z
            .string()
            .trim()
            .refine((value) => Number(value) > 0, {
              error: tValidation("quantity.required"),
            }),
        }),
      )
      .min(1, { error: tValidation("purchaseOrderItems.required") })
      .max(ITEMS_MAX),
    note: z
      .string()
      .trim()
      .max(500, { error: tValidation("inventoryNote.maxLength") }),
    supplierId: z
      .string()
      .min(1, { error: tValidation("supplierId.notSelected") }),
  });
};

export type PurchaseOrderForm = z.infer<
  ReturnType<typeof usePurchaseOrderFormSchema>
>;
