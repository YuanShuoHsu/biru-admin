import { useTranslations } from "next-intl";
import * as z from "zod";

const REASON_MAX_LENGTH = 1000;
const ACTION_MAX_LENGTH = 2000;

export const useIncidentFormSchema = (hadAction: boolean) => {
  const tInventory = useTranslations("inventory");
  const tValidation = useTranslations("validation");

  return z
    .object({
      action: z
        .string()
        .trim()
        .max(ACTION_MAX_LENGTH, {
          error: tInventory("incidents.maxLength", { max: ACTION_MAX_LENGTH }),
        }),
      discoveredAt: z
        .string()
        .min(1, { error: tInventory("incidents.discoveredAt.required") })
        .refine((value) => new Date(value) <= new Date(), {
          error: tInventory("incidents.discoveredAt.maxDateTime"),
        }),
      reason: z
        .string()
        .trim()
        .min(1, { error: tValidation("reason.required") })
        .max(REASON_MAX_LENGTH, {
          error: tInventory("incidents.maxLength", { max: REASON_MAX_LENGTH }),
        }),
      resolved: z.boolean(),
    })
    .refine(({ action, resolved }) => action || !(resolved || hadAction), {
      error: tInventory("incidents.action.required"),
      path: ["action"],
    });
};

export type IncidentForm = z.infer<ReturnType<typeof useIncidentFormSchema>>;
