import { useTranslations } from "next-intl";
import * as z from "zod";

import { transferShortageReasonValues } from "@/types/api";
import type { Ingredient, SuggestedIngredient } from "@/types/inventory";

export type ReceivableIngredient = Partial<Pick<Ingredient, "unitCode">> &
  SuggestedIngredient;

export const useReceiveTransferFormSchema = () => {
  const tInventory = useTranslations("inventory");
  const tValidation = useTranslations("validation");

  return z.object({
    items: z.array(
      z
        .object({
          id: z.string(),
          ingredient: z.custom<ReceivableIngredient | null>(),
          quantity: z.string(),
          receivedQuantity: z
            .string()
            .trim()
            .transform((value) => value.replace(/\.$/, "").replace(/^\./, "0."))
            .refine((value) => value !== "", {
              error: tValidation("quantity.required"),
            }),
          shortageReason: z.enum(["", ...transferShortageReasonValues]),
        })
        .superRefine(
          (
            { ingredient, quantity, receivedQuantity, shortageReason },
            context,
          ) => {
            const received = Number(receivedQuantity);
            const sent = Number(quantity);

            if (received > sent)
              context.addIssue({
                code: "custom",
                message: tInventory("transfers.form.receivedQuantity.exceeded"),
                path: ["receivedQuantity"],
              });
            if (received > 0 && !ingredient)
              context.addIssue({
                code: "custom",
                message: tValidation("ingredientId.notSelected"),
                path: ["ingredient"],
              });
            if (receivedQuantity && received < sent && !shortageReason)
              context.addIssue({
                code: "custom",
                message: tInventory("transfers.form.shortageReason.required"),
                path: ["shortageReason"],
              });
          },
        ),
    ),
    note: z
      .string()
      .trim()
      .max(500, { error: tValidation("inventoryNote.maxLength") }),
  });
};

export type ReceiveTransferFormInput = z.input<
  ReturnType<typeof useReceiveTransferFormSchema>
>;

export type ReceiveTransferFormOutput = z.output<
  ReturnType<typeof useReceiveTransferFormSchema>
>;
