import { useTranslations } from "next-intl";

import { SERVING_TEMPERATURE_OF_LEVEL } from "@/constants/menus";

import type { OrderItemResponse } from "@/types/orders";

export interface ChoiceLine {
  details: string[];
  text: string;
}

interface OrderItemChoiceLinesOptions {
  compact?: boolean;
}

export const useOrderItemChoiceLines = ({
  compact = false,
}: OrderItemChoiceLinesOptions = {}) => {
  const tCommon = useTranslations("common");
  const tOrder = useTranslations("order");

  const colon = tCommon("colon");
  const delimiter = tCommon("delimiter");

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

    const parts = [
      ...(servingTemperatureLevel
        ? [
            {
              label: tOrder(
                `menuItem.servingTemperatureLabels.${SERVING_TEMPERATURE_OF_LEVEL[servingTemperatureLevel]}`,
              ),
              value: tOrder(
                `menuItem.servingTemperatureLevels.${servingTemperatureLevel}`,
              ),
            },
          ]
        : []),
      ...(sweetnessLevel
        ? [
            {
              label: tOrder("menuItem.sweetness.label"),
              value: tOrder(`menuItem.sweetnessLevels.${sweetnessLevel}`),
            },
          ]
        : []),
      ...[...namesByGroup].map(([label, names]) => ({
        label,
        value: names.join(delimiter),
      })),
    ];

    if (!compact)
      return parts.map(({ label, value }) => `${label}${colon}${value}`);

    return parts.length
      ? [parts.map(({ value }) => value).join(delimiter)]
      : [];
  };

  return (item: OrderItemResponse): ChoiceLine[] => [
    ...getSelectionParts(item).map((text) => ({ details: [], text })),
    ...(item.addOns ?? []).map((addOn) => ({
      details: getSelectionParts(addOn),
      text: `${addOn.comboGroupName ?? tOrder("menuItem.addOn")}${colon}${addOn.menuItemName}`,
    })),
  ];
};
