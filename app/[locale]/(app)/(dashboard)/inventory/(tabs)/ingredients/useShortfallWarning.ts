import { useFormatter, useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";

import { apiClient } from "@/lib/api-client";

import type { Ingredient, IngredientShortfall } from "@/types/inventory";

import { localize } from "@/utils/locale";

const unitCodeOf = async (id: string, known: Ingredient[]) =>
  known.find((ingredient) => ingredient.id === id)?.unitCode ??
  apiClient
    .GET("/api/ingredients/{ingredientId}", {
      params: { path: { ingredientId: id } },
    })
    .then(({ data }) => data?.unitCode)
    .catch(() => undefined);

export const useShortfallWarning = () => {
  const format = useFormatter();
  const locale = useLocale();

  const tInventory = useTranslations("inventory");

  return async (
    shortfalls: IngredientShortfall[],
    known: Ingredient[] = [],
  ) => {
    if (!shortfalls.length) return;

    const unitCodes = await Promise.all(
      shortfalls.map(({ id }) => unitCodeOf(id, known)),
    );

    const items = shortfalls.map(({ name, shortfall }, index) => {
      const unitCode = unitCodes[index];
      const quantity = format.number(Number(shortfall), {
        maximumFractionDigits: 3,
      });

      return `${localize(name, locale)} ${unitCode ? `${quantity} ${tInventory(`units.${unitCode}`)}` : quantity}`;
    });

    enqueueSnackbar(
      tInventory("ingredients.shortfallRecorded", {
        items: format.list(items),
      }),
      { variant: "warning" },
    );
  };
};
