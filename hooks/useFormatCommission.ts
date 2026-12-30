import { useFormatter, useTranslations } from "next-intl";
import { useCallback } from "react";

import { useFormatMoney } from "@/hooks/useFormatMoney";

import type { PartnerCommissionPlan } from "@/types/partners";

export const useFormatCommission = () => {
  const format = useFormatter();

  const formatMoney = useFormatMoney();

  const tPartners = useTranslations("partners");

  return useCallback(
    (
      {
        commissionType,
        currency,
      }: Pick<PartnerCommissionPlan, "commissionType" | "currency">,
      value: string,
    ) =>
      commissionType === "percentage"
        ? tPartners("plans.commission.percentage", {
            percent: format.number(Number(value)),
          })
        : tPartners("plans.commission.fixed", {
            amount: formatMoney(Number(value), currency),
          }),
    [format, formatMoney, tPartners],
  );
};
