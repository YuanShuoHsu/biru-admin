import { useTranslations } from "next-intl";
import * as z from "zod";

const COMMISSION_RATE_PATTERN = /^(?:100|\d{1,2}(?:\.\d{1,2})?)?$/;
const EXTERNAL_STORE_ID_PATTERN = /^[\w.-]{1,100}$/;

export const useDeliveryPlatformStoreFormSchema = () => {
  const tOrganizations = useTranslations("organizations");

  return z.object({
    commissionRate: z
      .string()
      .trim()
      .regex(COMMISSION_RATE_PATTERN, {
        error: tOrganizations("deliveryPlatforms.commissionRate.invalid"),
      }),
    externalStoreId: z
      .string()
      .trim()
      .regex(EXTERNAL_STORE_ID_PATTERN, {
        error: tOrganizations("deliveryPlatforms.externalStoreId.invalid"),
      }),
    isEnabled: z.boolean(),
  });
};

export type DeliveryPlatformStoreForm = z.infer<
  ReturnType<typeof useDeliveryPlatformStoreFormSchema>
>;
