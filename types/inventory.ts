import {
  ingredientFilterFieldValues,
  ingredientSortFieldValues,
  inventoryReceiptFilterFieldValues,
  inventoryReceiptSortFieldValues,
  inventoryTransactionFilterFieldValues,
  inventoryTransactionSortFieldValues,
  inventoryTransferFilterFieldValues,
  inventoryTransferSortFieldValues,
  purchaseOrderFilterFieldValues,
  purchaseOrderSortFieldValues,
  recipeFilterFieldValues,
  recipeIngredientFilterFieldValues,
  recipeIngredientSortFieldValues,
  recipeSortFieldValues,
  supplierBillFilterFieldValues,
  supplierBillSortFieldValues,
  supplierFilterFieldValues,
  supplierSortFieldValues,
  type components,
} from "@/types/api";

export type BatchSuggestion = components["schemas"]["BatchSuggestionDto"];
export type BusinessDay = components["schemas"]["BusinessDayResponseDto"];
export type ImportResult = components["schemas"]["ImportResultDto"];
export type ImportRowResult = components["schemas"]["ImportRowResultDto"];
export type Ingredient = components["schemas"]["IngredientResponseDto"];
export type IngredientIncident =
  components["schemas"]["IngredientIncidentResponseDto"];
export type IngredientIncidentListResponse =
  components["schemas"]["IngredientIncidentListResponseDto"];
export type IngredientLot = components["schemas"]["IngredientLotResponseDto"];
export type IngredientLotEntry = components["schemas"]["IngredientLotEntryDto"];
export type IngredientLotEntryListResponse =
  components["schemas"]["IngredientLotEntryListDto"];
export type IngredientMenuItem = components["schemas"]["IngredientMenuItemDto"];
export type IngredientPriceHistory =
  components["schemas"]["IngredientPriceHistoryResponseDto"];
export type IngredientPriceHistoryListResponse =
  components["schemas"]["IngredientPriceHistoryListResponseDto"];
export type IngredientPriceImpact =
  components["schemas"]["IngredientPriceImpactResponseDto"];
export type IngredientPriceImpactItem =
  components["schemas"]["IngredientPriceImpactItemDto"];
export type IngredientListResponse =
  components["schemas"]["IngredientListResponseDto"];
export type IngredientShortfall =
  components["schemas"]["IngredientShortfallDto"];
export type InventoryReceipt =
  components["schemas"]["InventoryReceiptResponseDto"];
export type InventoryReceiptListResponse =
  components["schemas"]["InventoryReceiptListResponseDto"];
export type InventoryReceiptSuggestion =
  components["schemas"]["InventoryReceiptSuggestionDto"];
export type InventoryReceiptSummary =
  components["schemas"]["InventoryReceiptSummaryDto"];
export type InventoryReceiptTransaction =
  components["schemas"]["InventoryReceiptTransactionDto"];
export type InventoryTransaction =
  components["schemas"]["InventoryTransactionResponseDto"];
export type InventoryTransactionListResponse =
  components["schemas"]["InventoryTransactionListResponseDto"];
export type InventoryTransfer =
  components["schemas"]["InventoryTransferResponseDto"];
export type InventoryTransferDirection =
  components["schemas"]["InventoryTransferDirection"];
export type InventoryTransferItem =
  components["schemas"]["InventoryTransferItemDto"];
export type InventoryTransferListResponse =
  components["schemas"]["InventoryTransferListResponseDto"];
export type InventoryTransferStatus =
  components["schemas"]["InventoryTransferStatus"];
export type InventoryTransferStore =
  components["schemas"]["InventoryTransferStoreDto"];
export type InventoryTransferSummary =
  components["schemas"]["InventoryTransferSummaryDto"];
export type LotTransfer = components["schemas"]["LotTransferDto"];
export type LotTrace = components["schemas"]["LotTraceResponseDto"];
export type LotTraceScope = components["schemas"]["LotTraceScope"];
export type OrderLot = components["schemas"]["OrderLotDto"];
export type OrderLotTrace = components["schemas"]["OrderLotTraceResponseDto"];
export type PurchaseOrder = components["schemas"]["PurchaseOrderResponseDto"];
export type PurchaseOrderItem =
  components["schemas"]["PurchaseOrderItemResponseDto"];
export type PurchaseOrderListResponse =
  components["schemas"]["PurchaseOrderListResponseDto"];
export type PurchaseOrderStatus = components["schemas"]["PurchaseOrderStatus"];
export type PurchaseOrderSummary =
  components["schemas"]["PurchaseOrderSummaryDto"];
export type PurchaseOrderUnorderedItem =
  components["schemas"]["PurchaseOrderUnorderedItemResponseDto"];
export type Recipe = components["schemas"]["RecipeResponseDto"];
export type RecipeListResponse = components["schemas"]["RecipeListResponseDto"];
export type MenuItemRecipeDetail =
  components["schemas"]["MenuItemRecipeDetailResponseDto"];
export type RecipeRatioText =
  components["schemas"]["RecipeRatioTextResponseDto"];
export type RecipeIngredient =
  components["schemas"]["RecipeIngredientResponseDto"];
export type RecipeIngredientListResponse =
  components["schemas"]["RecipeIngredientListResponseDto"];
export type SuggestedIngredient =
  components["schemas"]["SuggestedIngredientDto"];
export type Supplier = components["schemas"]["SupplierResponseDto"];
export type SupplierBill = components["schemas"]["SupplierBillResponseDto"];
export type SupplierBillListResponse =
  components["schemas"]["SupplierBillListResponseDto"];
export type SupplierBillStatus = components["schemas"]["SupplierBillStatus"];
export type SupplierBillSuggestion =
  components["schemas"]["SupplierBillSuggestionDto"];
export type SupplierBillSummary =
  components["schemas"]["SupplierBillSummaryDto"];
export type SupplierIngredient =
  components["schemas"]["SupplierIngredientResponseDto"];
export type SupplierListResponse =
  components["schemas"]["SupplierListResponseDto"];
export type SupplierPayable = components["schemas"]["SupplierPayableDto"];
export type SupplierPayablesResponse =
  components["schemas"]["SupplierPayablesResponseDto"];
export type TakeawayPackaging =
  components["schemas"]["TakeawayPackagingResponseDto"];
export type TracedLot = components["schemas"]["TracedLotDto"];
export type TracedOrder = components["schemas"]["TracedOrderDto"];
export type UntrackedIngredient =
  components["schemas"]["UntrackedIngredientDto"];

export type CreateIngredientDto = components["schemas"]["CreateIngredientDto"];
export type CreatePurchaseOrderDto =
  components["schemas"]["CreatePurchaseOrderDto"];
export type CreateSupplierBillDto =
  components["schemas"]["CreateSupplierBillDto"];
export type PaySupplierBillDto = components["schemas"]["PaySupplierBillDto"];
export type UpdatePurchaseOrderDto =
  components["schemas"]["UpdatePurchaseOrderDto"];

export type UpdateSupplierBillDto =
  components["schemas"]["UpdateSupplierBillDto"];

export type UnitCode = components["schemas"]["UnitCode"];
export type BaseUnitCode = Exclude<UnitCode, "KGM" | "LTR">;

export type IngredientFilterField =
  (typeof ingredientFilterFieldValues)[number];
export type IngredientSortField = (typeof ingredientSortFieldValues)[number];
export type InventoryReceiptFilterField =
  (typeof inventoryReceiptFilterFieldValues)[number];
export type InventoryReceiptSortField =
  (typeof inventoryReceiptSortFieldValues)[number];
export type InventoryTransactionFilterField =
  (typeof inventoryTransactionFilterFieldValues)[number];
export type InventoryTransactionSortField =
  (typeof inventoryTransactionSortFieldValues)[number];
export type InventoryTransferFilterField =
  (typeof inventoryTransferFilterFieldValues)[number];
export type InventoryTransferSortField =
  (typeof inventoryTransferSortFieldValues)[number];
export type PurchaseOrderFilterField =
  (typeof purchaseOrderFilterFieldValues)[number];
export type PurchaseOrderSortField =
  (typeof purchaseOrderSortFieldValues)[number];
export type RecipeFilterField = (typeof recipeFilterFieldValues)[number];
export type RecipeSortField = (typeof recipeSortFieldValues)[number];
export type RecipeIngredientFilterField =
  (typeof recipeIngredientFilterFieldValues)[number];
export type RecipeIngredientSortField =
  (typeof recipeIngredientSortFieldValues)[number];
export type SupplierBillFilterField =
  (typeof supplierBillFilterFieldValues)[number];
export type SupplierBillSortField =
  (typeof supplierBillSortFieldValues)[number];
export type SupplierFilterField = (typeof supplierFilterFieldValues)[number];
export type SupplierSortField = (typeof supplierSortFieldValues)[number];
