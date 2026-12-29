import { useTranslations } from "next-intl";
import * as z from "zod";

export type LotHoldAction = "discard" | "hold" | "release";

export const useLotHoldFormSchema = (action: LotHoldAction) => {
  const tInventory = useTranslations("inventory");
  const tValidation = useTranslations("validation");

  return z.object({
    note: z
      .string()
      .trim()
      .min(action === "hold" ? 1 : 0, {
        error: tInventory("lots.holdReason.required"),
      })
      .max(500, { error: tValidation("inventoryNote.maxLength") }),
  });
};

export type LotHoldForm = z.infer<ReturnType<typeof useLotHoldFormSchema>>;
