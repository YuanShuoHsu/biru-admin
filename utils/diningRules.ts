import * as z from "zod";

export const DINING_RULES_NAME_MAX_LENGTH = 100;
export const DINING_RULES_DESCRIPTION_MAX_LENGTH = 2000;
export const EXTRA_DINING_RULES_MAX_LENGTH = 500;

export const localizedTextSchema = (max: number, message: string) =>
  z.record(z.string(), z.string().trim().max(max, { error: message }));
