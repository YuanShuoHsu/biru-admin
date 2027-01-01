import { useTranslations } from "next-intl";

import type { OrderItemResponse } from "@/types/orders";

export interface ChoiceLine {
  detail?: string;
  text: string;
}

export const useOrderItemChoiceLines = () => {
  const tCommon = useTranslations("common");
  const tOrder = useTranslations("order");

  const getSelectionText = ({
    modifiers,
    servingTemperatureLevel,
    sweetnessLevel,
  }: Pick<
    OrderItemResponse,
    "modifiers" | "servingTemperatureLevel" | "sweetnessLevel"
  >) =>
    [
      ...(servingTemperatureLevel
        ? [
            tOrder(
              `menuItem.servingTemperatureLevels.${servingTemperatureLevel}`,
            ),
          ]
        : []),
      ...(sweetnessLevel
        ? [tOrder(`menuItem.sweetnessLevels.${sweetnessLevel}`)]
        : []),
      ...(modifiers ?? []).map(({ modifierName }) => modifierName),
    ].join(tCommon("delimiter"));

  return (item: OrderItemResponse): ChoiceLine[] => {
    const selection = getSelectionText(item);

    return [
      ...(selection ? [{ text: selection }] : []),
      ...(item.addOns ?? []).map((addOn) => ({
        detail: getSelectionText(addOn),
        text: `${addOn.comboGroupName ?? tOrder("menuItem.addOn")}${tCommon("colon")}${addOn.menuItemName}`,
      })),
    ];
  };
};
