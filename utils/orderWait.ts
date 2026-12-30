import type { AdminOrderResponse, KitchenOrderResponse } from "@/types/orders";

const WARNING_MINUTES = 5;
const ERROR_MINUTES = 10;

export type WaitColor = "error" | "warning";

export const getWaitingSince = ({
  orderDate,
  paymentDate,
  pickupTime,
}: Pick<
  AdminOrderResponse | KitchenOrderResponse,
  "orderDate" | "paymentDate" | "pickupTime"
>) => new Date(pickupTime ?? paymentDate ?? orderDate);

export const getWaitColor = (
  waitingSince: Date,
  now: Date,
): WaitColor | undefined => {
  const waitedMinutes = (now.getTime() - waitingSince.getTime()) / 60_000;

  if (waitedMinutes >= ERROR_MINUTES) return "error";
  if (waitedMinutes >= WARNING_MINUTES) return "warning";
};
