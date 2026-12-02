import * as z from "zod";

export const updatePointSettingFormSchema = z.object({
  accountingValuePerPoint: z.string().trim(),
});

export type UpdatePointSettingForm = z.infer<
  typeof updatePointSettingFormSchema
>;
