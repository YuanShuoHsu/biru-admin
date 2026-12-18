import { useTranslations } from "next-intl";
import * as z from "zod";

// https://developers.ecpay.com.tw/?p=2862
const MERCHANT_ID_PATTERN = /^[A-Za-z0-9]{1,10}$/;
const HASH_PATTERN = /^[A-Za-z0-9]{16}$/;

export const useEcpayMerchantFormSchema = () => {
  const tOrganizations = useTranslations("organizations");

  return z.object({
    hashIv: z
      .string()
      .trim()
      .regex(HASH_PATTERN, {
        error: tOrganizations("ecpayMerchants.hash.invalid"),
      }),
    hashKey: z
      .string()
      .trim()
      .regex(HASH_PATTERN, {
        error: tOrganizations("ecpayMerchants.hash.invalid"),
      }),
    merchantId: z
      .string()
      .trim()
      .regex(MERCHANT_ID_PATTERN, {
        error: tOrganizations("ecpayMerchants.merchantIdInvalid"),
      }),
  });
};

export type EcpayMerchantForm = z.infer<
  ReturnType<typeof useEcpayMerchantFormSchema>
>;
