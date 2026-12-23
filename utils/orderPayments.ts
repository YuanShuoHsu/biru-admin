import type { AdminOrderResponse } from "@/types/orders";

export const isCashDue = ({ orderStatus, paymentMethod }: AdminOrderResponse) =>
  orderStatus === "OrderPaymentDue" && paymentMethod === "Cash";
