import { useTranslations } from "next-intl";
import * as z from "zod";

import type { Ingredient } from "@/types/inventory";

export const ITEMS_MAX = 200;
export const PACKAGES_MAX = 999999.999;
export const PRICE_MAX = 99999999.99;
export const QUANTITY_MAX = 999999999.999;
export const SUPPLIER_LOT_NUMBER_MAX_LENGTH = 100;

export type ReceiptIngredientOption = Pick<
  Ingredient,
  "id" | "name" | "packageQuantity" | "packageUnitCode" | "unitCode"
> &
  Partial<Pick<Ingredient, "price" | "priceCurrency" | "supplierId">> & {
    recipeId?: string | null;
  };

export const useInventoryReceiptFormSchema = () => {
  const tInventory = useTranslations("inventory");
  const tValidation = useTranslations("validation");

  return z.object({
    items: z
      .array(
        z
          .object({
            amount: z
              .string()
              .trim()
              .transform((value) => value.replace(/\.$/, ""))
              .refine((value) => Number(value) > 0, {
                error: tValidation("quantity.required"),
              }),
            expiresOn: z
              .string()
              .refine((value) => !value || !Number.isNaN(Date.parse(value)), {
                error: tValidation("dateTime.invalid"),
              }),
            ingredient: z
              .custom<ReceiptIngredientOption | null>()
              .refine((value) => value !== null, {
                error: tValidation("ingredientId.notSelected"),
              }),
            price: z
              .string()
              .trim()
              .transform((value) =>
                value.replace(/\.$/, "").replace(/^\./, "0."),
              ),
            supplierLotNumber: z
              .string()
              .trim()
              .max(SUPPLIER_LOT_NUMBER_MAX_LENGTH, {
                error: tValidation("supplierLotNumber.maxLength", {
                  max: SUPPLIER_LOT_NUMBER_MAX_LENGTH,
                }),
              }),
            unit: z.enum(["packages", "quantity"]),
          })
          .superRefine(({ amount, unit }, context) => {
            const [pattern, max] =
              unit === "packages"
                ? [/^\d{1,6}(\.\d{1,3})?$/, PACKAGES_MAX]
                : [/^\d{1,9}(\.\d{1,3})?$/, QUANTITY_MAX];

            if (Number(amount) > 0 && !pattern.test(amount))
              context.addIssue({
                code: "custom",
                message: tValidation("number.max", { max }),
                path: ["amount"],
              });
          }),
      )
      .min(1, { error: tInventory("receipts.form.items.required") })
      .max(ITEMS_MAX),
    note: z
      .string()
      .trim()
      .max(500, { error: tValidation("inventoryNote.maxLength") }),
    receivedAt: z
      .string()
      .nullable()
      .refine((value) => value === null || !Number.isNaN(Date.parse(value)), {
        error: tValidation("dateTime.invalid"),
      }),
    supplierId: z.string(),
  });
};

export type InventoryReceiptFormInput = z.input<
  ReturnType<typeof useInventoryReceiptFormSchema>
>;

export type InventoryReceiptFormOutput = z.output<
  ReturnType<typeof useInventoryReceiptFormSchema>
>;

export type InventoryReceiptItemFormInput =
  InventoryReceiptFormInput["items"][number];
