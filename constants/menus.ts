import type {
  ServingTemperature,
  ServingTemperatureLevel,
} from "@/types/menus";

export const MAX_ORDER_ITEM_OPTIONS = 20;

export const MODIFIER_GROUP_MAX_SELECTION_COUNT = 99;

export const SERVING_TEMPERATURE_OF_LEVEL: Record<
  ServingTemperatureLevel,
  ServingTemperature
> = {
  RegularIce: "Iced",
  LessIce: "Iced",
  LightIce: "Iced",
  NoIce: "Iced",
  Warm: "Hot",
  Hot: "Hot",
};
