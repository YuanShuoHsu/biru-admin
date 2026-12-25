import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useCallback } from "react";

import type { AdminOrderResponse, CustomerMilestone } from "@/types/orders";

export const useCustomerMilestones = () => {
  const tCommon = useTranslations("common");
  const tOrders = useTranslations("orders");

  const getMilestoneLabel = useCallback(
    ({ scope, serial }: CustomerMilestone) =>
      tOrders(`customerMilestone.${scope}`, { serial }),
    [tOrders],
  );

  const notifyMilestones = useCallback(
    (orders: AdminOrderResponse[]) => {
      for (const { customerMilestones, orderNumber } of orders)
        if (customerMilestones?.length)
          enqueueSnackbar(
            tOrders("customerMilestone.reached", {
              milestones: customerMilestones
                .map(getMilestoneLabel)
                .join(tCommon("delimiter")),
              orderNumber,
            }),
            { persist: true, variant: "info" },
          );
    },
    [getMilestoneLabel, tCommon, tOrders],
  );

  return { getMilestoneLabel, notifyMilestones };
};
