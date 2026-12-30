import { useTranslations } from "next-intl";

import { Chip, type ChipProps } from "@mui/material";

import { deliveryPlatformValues } from "@/types/api";
import type { OrderPaymentMethod } from "@/types/orders";

interface DeliveryPlatformChipProps {
  paymentMethod: OrderPaymentMethod;
  size?: ChipProps["size"];
}

// 外送平台的訂單由平台收款，付款方式就是訂單來源
const DeliveryPlatformChip = ({
  paymentMethod,
  size,
}: DeliveryPlatformChipProps) => {
  const tOrder = useTranslations("order");

  const platform = deliveryPlatformValues.find(
    (value) => value === paymentMethod,
  );
  if (!platform) return null;

  return (
    <Chip
      color="secondary"
      label={tOrder(`checkout.payment.${platform}`)}
      size={size}
    />
  );
};

export default DeliveryPlatformChip;
