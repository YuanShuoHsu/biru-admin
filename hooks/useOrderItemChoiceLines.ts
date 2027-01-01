import { useTranslations } from "next-intl";

import { SERVING_TEMPERATURE_OF_LEVEL } from "@/constants/menus";

import type { OrderItemResponse } from "@/types/orders";

export interface ChoiceLine {
  details: string[];
  text: string;
}

export const useOrderItemChoiceLines = () => {
  const tCommon = useTranslations("common");
  const tOrder = useTranslations("order");

  const colon = tCommon("colon");

  const getSelectionParts = ({
    modifiers,
    servingTemperatureLevel,
    sweetnessLevel,
  }: Pick<
    OrderItemResponse,
    "modifiers" | "servingTemperatureLevel" | "sweetnessLevel"
  >) => {
    const namesByGroup = new Map<string, string[]>();
    for (const { modifierGroupName, modifierName } of modifiers ?? [])
      namesByGroup.set(modifierGroupName, [
        ...(namesByGroup.get(modifierGroupName) ?? []),
        modifierName,
      ]);

    return [
      ...(servingTemperatureLevel
        ? [
            `${tOrder(`menuItem.servingTemperatureLabels.${SERVING_TEMPERATURE_OF_LEVEL[servingTemperatureLevel]}`)}${colon}${tOrder(`menuItem.servingTemperatureLevels.${servingTemperatureLevel}`)}`,
          ]
        : []),
      ...(sweetnessLevel
        ? [
            `${tOrder("menuItem.sweetness.label")}${colon}${tOrder(`menuItem.sweetnessLevels.${sweetnessLevel}`)}`,
          ]
        : []),
      ...[...namesByGroup].map(
        ([groupName, names]) =>
          `${groupName}${colon}${names.join(tCommon("delimiter"))}`,
      ),
    ];
  };

  return (item: OrderItemResponse): ChoiceLine[] => [
    ...getSelectionParts(item).map((text) => ({ details: [], text })),
    ...(item.addOns ?? []).map((addOn) => ({
      details: getSelectionParts(addOn),
      text: `${addOn.comboGroupName ?? tOrder("menuItem.addOn")}${colon}${addOn.menuItemName}`,
    })),
  ];
};
