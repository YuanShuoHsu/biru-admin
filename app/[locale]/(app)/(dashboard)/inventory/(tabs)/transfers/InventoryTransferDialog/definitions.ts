import { useTranslations } from "next-intl";
import * as z from "zod";

import {
  ITEMS_MAX,
  PACKAGES_MAX,
  QUANTITY_MAX,
} from "@/app/[locale]/(app)/(dashboard)/inventory/(tabs)/receipts/InventoryReceiptDialog/definitions";

import type { Ingredient } from "@/types/inventory";

export const useInventoryTransferFormSchema = () => {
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
            ingredient: z
              .custom<Ingredient | null>()
              .refine((value) => value !== null, {
                error: tValidation("ingredientId.notSelected"),
              }),
            lotId: z.string(),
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
      .min(1, { error: tInventory("transfers.form.items.required") })
      .max(ITEMS_MAX)
      .superRefine((items, context) =>
        items.forEach(({ ingredient, lotId }, index) => {
          if (
            items.findIndex(
              (item) =>
                item.ingredient?.id === ingredient?.id && item.lotId === lotId,
            ) < index
          )
            context.addIssue({
              code: "custom",
              message: tInventory("transfers.form.items.duplicate"),
              path: [index, "ingredient"],
            });
        }),
      ),
    note: z
      .string()
      .trim()
      .max(500, { error: tValidation("inventoryNote.maxLength") }),
    toOrganizationId: z
      .string()
      .min(1, { error: tInventory("transfers.form.toStore.required") }),
  });
};

export type InventoryTransferFormInput = z.input<
  ReturnType<typeof useInventoryTransferFormSchema>
>;

export type InventoryTransferFormOutput = z.output<
  ReturnType<typeof useInventoryTransferFormSchema>
>;

export type InventoryTransferItemFormInput =
  InventoryTransferFormInput["items"][number];
