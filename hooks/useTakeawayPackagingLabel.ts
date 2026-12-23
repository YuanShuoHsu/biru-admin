import { useTranslations } from "next-intl";
import { useCallback } from "react";

import type { TakeawayPackaging } from "@/types/inventory";

export const useTakeawayPackagingLabel = () => {
  const tCatalog = useTranslations("catalog");
  const tMenus = useTranslations("menus");

  return useCallback(
    ({
      cupSeal,
      cupSize,
      servingTemperature,
    }: Pick<TakeawayPackaging, "cupSeal" | "cupSize" | "servingTemperature">) =>
      [
        tMenus(`items.servingTemperatures.options.${servingTemperature}`),
        tCatalog(`modifiers.cupSize.options.${cupSize}`),
        tCatalog(`modifiers.cupSeal.options.${cupSeal}`),
      ].join(" · "),
    [tCatalog, tMenus],
  );
};
