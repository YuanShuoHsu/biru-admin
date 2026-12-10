import { useTranslations } from "next-intl";
import * as z from "zod";

export const useEquipmentFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z.object({
    brand: z
      .string()
      .trim()
      .max(100, { error: tValidation("equipmentBrand.maxLength") }),
    model: z
      .string()
      .trim()
      .max(100, { error: tValidation("equipmentModel.maxLength") }),
    name: z
      .string()
      .trim()
      .min(1, { error: tValidation("equipmentName.required") })
      .max(50, { error: tValidation("equipmentName.maxLength") }),
    note: z
      .string()
      .trim()
      .max(500, { error: tValidation("equipmentNote.maxLength") }),
    purchasedOn: z
      .string()
      .refine((value) => !value || !Number.isNaN(Date.parse(value)), {
        error: tValidation("dateTime.invalid"),
      }),
  });
};

export type EquipmentForm = z.infer<ReturnType<typeof useEquipmentFormSchema>>;
