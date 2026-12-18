import { useTranslations } from "next-intl";
import * as z from "zod";

export const useEquipmentTaskFormSchema = () => {
  const tValidation = useTranslations("validation");

  const interval = (max: number) =>
    z
      .number()
      .int({ error: tValidation("number.integer") })
      .min(1, { error: tValidation("number.min", { min: 1 }) })
      .max(max, { error: tValidation("number.max", { max }) })
      .nullable();

  return z
    .object({
      intervalDays: interval(3650),
      intervalServings: interval(1_000_000),
      menuItemIds: z.array(z.string()),
      name: z
        .string()
        .trim()
        .min(1, { error: tValidation("equipmentTaskName.required") })
        .max(50, { error: tValidation("equipmentTaskName.maxLength") }),
    })
    .superRefine((data, ctx) => {
      if (data.intervalDays === null && data.intervalServings === null)
        for (const path of ["intervalDays", "intervalServings"])
          ctx.addIssue({
            code: "custom",
            message: tValidation("equipmentTaskInterval.required"),
            path: [path],
          });

      if (data.intervalServings !== null && data.menuItemIds.length === 0)
        ctx.addIssue({
          code: "custom",
          message: tValidation("equipmentTaskMenuItems.required"),
          path: ["menuItemIds"],
        });
    });
};

export type EquipmentTaskForm = z.infer<
  ReturnType<typeof useEquipmentTaskFormSchema>
>;
