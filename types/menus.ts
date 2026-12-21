import {
  type components,
  addOnFilterFieldValues,
  addOnSortFieldValues,
  menuItemFilterFieldValues,
  menuItemSortFieldValues,
  menuSectionFilterFieldValues,
  menuSectionSortFieldValues,
  modifierFilterFieldValues,
  modifierGroupFilterFieldValues,
  modifierGroupSortFieldValues,
  modifierSortFieldValues,
} from "@/types/api";

export type Menu = components["schemas"]["MenuResponseDto"];
export type MenuSection = components["schemas"]["MenuSectionResponseDto"];
export type MenuSectionListResponse =
  components["schemas"]["MenuSectionListResponseDto"];
export type MenuItem = components["schemas"]["MenuItemResponseDto"];
export type MenuItemListResponse =
  components["schemas"]["MenuItemListResponseDto"];
export type MenuItemAddOn = components["schemas"]["MenuItemAddOnResponseDto"];
export type MenuItemAddOnListResponse =
  components["schemas"]["MenuItemAddOnListResponseDto"];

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

export type ModifierGroup = components["schemas"]["ModifierGroupResponseDto"];
export type ModifierGroupListResponse =
  components["schemas"]["ModifierGroupListResponseDto"];
export type Modifier = components["schemas"]["ModifierResponseDto"];
export type ModifierListResponse =
  components["schemas"]["ModifierListResponseDto"];
export type MenuItemModifierGroup =
  components["schemas"]["MenuItemModifierGroupResponseDto"];
export type MenuItemModifierGroupListResponse =
  components["schemas"]["MenuItemModifierGroupListResponseDto"];

export type ItemAvailability = components["schemas"]["ItemAvailability"];

export type MenuSectionFilterField =
  (typeof menuSectionFilterFieldValues)[number];
export type MenuSectionSortField = (typeof menuSectionSortFieldValues)[number];

export type MenuItemFilterField = (typeof menuItemFilterFieldValues)[number];
export type MenuItemSortField = (typeof menuItemSortFieldValues)[number];

export type AddOnFilterField = (typeof addOnFilterFieldValues)[number];
export type AddOnSortField = (typeof addOnSortFieldValues)[number];

export type ModifierGroupFilterField =
  (typeof modifierGroupFilterFieldValues)[number];
export type ModifierGroupSortField =
  (typeof modifierGroupSortFieldValues)[number];

export type ModifierFilterField = (typeof modifierFilterFieldValues)[number];
export type ModifierSortField = (typeof modifierSortFieldValues)[number];
export type ServingTemperature = components["schemas"]["ServingTemperature"];
export type ServingTemperatureLevel =
  components["schemas"]["ServingTemperatureLevel"];
export type Sweetness = components["schemas"]["Sweetness"];
export type SweetnessLevel = components["schemas"]["SweetnessLevel"];
export type SpiceLevel = components["schemas"]["SpiceLevel"];
