import { useTranslations } from "next-intl";
import * as z from "zod";

export const useWifiFormSchema = () => {
  const tValidation = useTranslations("validation");

  return z
    .object({
      password: z.string().trim(),
      ssid: z.string().trim(),
    })
    .refine(({ password, ssid }) => !password || !!ssid, {
      error: tValidation("wifiSsid.requiredWithPassword"),
      path: ["ssid"],
    });
};

export type UpdateWifiForm = z.infer<ReturnType<typeof useWifiFormSchema>>;
