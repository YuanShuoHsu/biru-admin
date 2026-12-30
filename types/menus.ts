import type { components } from "@/types/api";

export type Menu = components["schemas"]["MenuResponseDto"];
export type DiningRules = components["schemas"]["DiningRulesDto"];
export type MenuItem = components["schemas"]["MenuItemResponseDto"];

export type OrderMenu = components["schemas"]["OrderMenuResponseDto"];
export type OrderMenuSection =
  components["schemas"]["OrderMenuSectionResponseDto"];
export type OrderMenuItem = components["schemas"]["OrderMenuItemResponseDto"];
export type OrderMenuOffer = components["schemas"]["OrderMenuOfferResponseDto"];
export type OrderMenuAddOn = components["schemas"]["OrderMenuAddOnResponseDto"];
export type OrderMenuAddOnItem =
  components["schemas"]["OrderMenuAddOnItemResponseDto"];
export type OrderMenuModifierGroup =
  components["schemas"]["OrderMenuModifierGroupResponseDto"];
export type OrderMenuModifier =
  components["schemas"]["OrderMenuModifierResponseDto"];

export type ItemAvailability = components["schemas"]["ItemAvailability"];

export type ServingTemperature = components["schemas"]["ServingTemperature"];
export type ServingTemperatureLevel =
  components["schemas"]["ServingTemperatureLevel"];
export type SweetnessLevel = components["schemas"]["SweetnessLevel"];
export type SpiceLevel = components["schemas"]["SpiceLevel"];
