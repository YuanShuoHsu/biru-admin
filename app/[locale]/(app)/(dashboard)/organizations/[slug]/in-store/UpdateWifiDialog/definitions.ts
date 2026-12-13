import { useTranslations } from "next-intl";
import * as z from "zod";

export const useWifiFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z
    .object({
      password: z.string().regex(/^(?:[\x20-\x7e]{1,63}|[\da-f]{64})?$/i, {
        error: tValidation("wifiPassword.invalid"),
      }),
      ssid: z
        .string()
        .trim()
        .refine((ssid) => new TextEncoder().encode(ssid).length <= 32, {
          error: tValidation("wifiSsid.tooLong"),
        }),
    })
    .refine(({ password, ssid }) => !password || !!ssid, {
      error: tValidation("wifiSsid.requiredWithPassword"),
      path: ["ssid"],
    });
};

export type UpdateWifiForm = z.infer<ReturnType<typeof useWifiFormSchema>>;
