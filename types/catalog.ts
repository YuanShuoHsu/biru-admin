import type { components } from "@/types/api";

export type CatalogSection = components["schemas"]["CatalogSectionResponseDto"];
export type CatalogSectionListResponse =
  components["schemas"]["CatalogSectionListResponseDto"];
export type CreateCatalogSectionDto =
  components["schemas"]["CreateCatalogSectionDto"];
export type UpdateCatalogSectionDto =
  components["schemas"]["UpdateCatalogSectionDto"];
export type CatalogItem = components["schemas"]["CatalogItemResponseDto"];
export type CatalogItemListRow = components["schemas"]["CatalogItemListRowDto"];
export type DrinkFacts = components["schemas"]["DrinkFactsDto"];
export type IngredientOrigins = components["schemas"]["IngredientOriginsDto"];
export type CatalogItemListResponse =
  components["schemas"]["CatalogItemListResponseDto"];
export type CatalogItemReferenceListResponse =
  components["schemas"]["CatalogItemReferenceListResponseDto"];
export type CatalogItemComboGroup =
  components["schemas"]["CatalogItemComboGroupResponseDto"];
export type CatalogItemComboGroupListResponse =
  components["schemas"]["CatalogItemComboGroupListResponseDto"];
export type CatalogModifierGroup =
  components["schemas"]["CatalogModifierGroupResponseDto"];
export type CatalogModifierGroupListResponse =
  components["schemas"]["CatalogModifierGroupListResponseDto"];
export type CatalogModifier =
  components["schemas"]["CatalogModifierResponseDto"];
export type CatalogModifierListResponse =
  components["schemas"]["CatalogModifierListResponseDto"];
export type StaffBenefit = components["schemas"]["StaffBenefit"];
export type CupSize = components["schemas"]["CupSize"];
export type CupSeal = components["schemas"]["CupSeal"];
export type StoreCatalogItem =
  components["schemas"]["StoreCatalogItemResponseDto"];
export type StoreCatalogItemListResponse =
  components["schemas"]["StoreCatalogItemListResponseDto"];
export type StoreCatalogItemFilterField =
  components["schemas"]["StoreCatalogItemFilterField"];
export type StoreCatalogItemSortField =
  components["schemas"]["StoreCatalogItemSortField"];
export type StoreCatalogSection =
  components["schemas"]["StoreCatalogSectionResponseDto"];
export type StoreCatalogSectionListResponse =
  components["schemas"]["StoreCatalogSectionListResponseDto"];
export type StoreCatalogModifier =
  components["schemas"]["StoreCatalogModifierResponseDto"];
export type StoreCatalogModifierListResponse =
  components["schemas"]["StoreCatalogModifierListResponseDto"];
export type StoreListingLabels = components["schemas"]["MenuLabelsDto"];

// 還沒上傳的圖片是 data URL，影片和 3D 模型是 blob URL
export type CatalogMediaValue = Required<
  components["schemas"]["CatalogMediaDto"]
>;
export type CatalogMediaUpload =
  components["schemas"]["CatalogMediaUploadResponseDto"];
