import { useTranslations } from "next-intl";
import * as z from "zod";

import { ORDER_LABEL_SIZE_MM } from "@/constants/orderLabels";

export const useOrderLabelFormSchema = () => {
  const tValidation = useTranslations("validation");

  const sizeMm = ({ max, min }: { max: number; min: number }) =>
    z
      .string()
      .refine(
        (value) =>
          /^\d+$/.test(value) && Number(value) >= min && Number(value) <= max,
        { error: tValidation("orderLabelSize.invalid", { max, min }) },
      );

  return z.object({
    autoPrint: z.boolean(),
    heightMm: sizeMm(ORDER_LABEL_SIZE_MM.heightMm),
    widthMm: sizeMm(ORDER_LABEL_SIZE_MM.widthMm),
  });
};

export type UpdateOrderLabelForm = z.infer<
  ReturnType<typeof useOrderLabelFormSchema>
>;
