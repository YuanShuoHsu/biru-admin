import { type NumberFormatOptions, useFormatter } from "next-intl";
import { useCallback } from "react";

export const useFormatMoney = () => {
  const format = useFormatter();

  return useCallback(
    (
      value: number,
      currency: string | null | undefined,
      options?: NumberFormatOptions,
    ) =>
      format.number(value, {
        maximumFractionDigits: 3,
        minimumFractionDigits: 0,
        ...(currency && { currency, style: "currency" }),
        ...options,
      }),
    [format],
  );
};
