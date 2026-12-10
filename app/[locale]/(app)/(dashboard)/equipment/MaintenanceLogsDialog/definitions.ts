import { useTranslations } from "next-intl";
import * as z from "zod";

export const useMaintenanceLogFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z.object({
    note: z
      .string()
      .trim()
      .max(500, { error: tValidation("equipmentNote.maxLength") }),
    performedAt: z
      .string()
      .nullable()
      .refine((value) => value === null || !Number.isNaN(Date.parse(value)), {
        error: tValidation("dateTime.invalid"),
      })
      .refine((value) => value === null || new Date(value) <= new Date(), {
        error: tValidation("maintenancePerformedAt.maxDateTime"),
      }),
    taskId: z.string().min(1, { error: tValidation("equipmentTask.required") }),
  });
};

export type MaintenanceLogForm = z.infer<
  ReturnType<typeof useMaintenanceLogFormSchema>
>;
