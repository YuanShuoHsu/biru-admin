import { useFormatter, useTranslations } from "next-intl";
import { useCallback } from "react";

import { useFormatMoney } from "@/hooks/useFormatMoney";

import type { PartnerCommissionType } from "@/types/partners";

export const useFormatCommission = () => {
  const format = useFormatter();

  const formatMoney = useFormatMoney();

  const tPartners = useTranslations("partners");

  return useCallback(
    (type: PartnerCommissionType, value: string) =>
      type === "percentage"
        ? tPartners("plans.commission.percentage", {
            percent: format.number(Number(value)),
          })
        : tPartners("plans.commission.fixed", {
            amount: formatMoney(Number(value), "TWD"),
          }),
    [format, formatMoney, tPartners],
  );
};
