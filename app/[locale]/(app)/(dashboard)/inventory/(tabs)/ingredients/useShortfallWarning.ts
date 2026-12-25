import { useFormatter, useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";

import type { IngredientShortfall } from "@/types/inventory";

import { localize } from "@/utils/locale";

export const useShortfallWarning = () => {
  const format = useFormatter();
  const locale = useLocale();

  const tInventory = useTranslations("inventory");

  return (shortfalls: IngredientShortfall[]) => {
    if (!shortfalls.length) return;

    const items = shortfalls.map(
      ({ name, shortfall, unitCode }) =>
        `${localize(name, locale)} ${format.number(Number(shortfall), { maximumFractionDigits: 3 })} ${tInventory(`units.${unitCode}`)}`,
    );

    enqueueSnackbar(
      tInventory("ingredients.shortfallRecorded", {
        items: format.list(items),
      }),
      { variant: "warning" },
    );
  };
};
