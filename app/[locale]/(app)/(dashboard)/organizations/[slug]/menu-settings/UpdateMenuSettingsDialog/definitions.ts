import * as z from "zod";

export const menuSettingsFormSchema = z.object({
  allowLocalMenuItems: z.boolean(),
  allowLocalPricing: z.boolean(),
});

export type UpdateMenuSettingsForm = z.infer<typeof menuSettingsFormSchema>;

export const MENU_SETTINGS = [
  "allowLocalMenuItems",
  "allowLocalPricing",
] as const satisfies (keyof UpdateMenuSettingsForm)[];
