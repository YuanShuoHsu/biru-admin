import * as z from "zod";

import { organizationOperatingTypeValues } from "@/types/api";

export const operatingTypeFormSchema = z.object({
  operatingType: z.enum(organizationOperatingTypeValues),
});

export type OperatingTypeForm = z.infer<typeof operatingTypeFormSchema>;
