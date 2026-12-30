import { cache } from "react";

import { fetcher } from "./fetcher";

import type {
  Ingredient,
  IngredientFilterField,
  IngredientIncidentListResponse,
  IngredientListResponse,
  IngredientLot,
  IngredientLotEntryListResponse,
  IngredientPriceHistoryListResponse,
  IngredientSortField,
  InventoryReceipt,
  InventoryReceiptFilterField,
  InventoryReceiptListResponse,
  InventoryReceiptSortField,
  InventoryTransactionFilterField,
  InventoryTransactionListResponse,
  InventoryTransactionSortField,
  InventoryTransfer,
  InventoryTransferFilterField,
  InventoryTransferListResponse,
  InventoryTransferSortField,
  LotTrace,
  LotTraceScope,
  MenuItemRecipeDetail,
  PurchaseOrder,
  PurchaseOrderFilterField,
  PurchaseOrderListResponse,
  PurchaseOrderSortField,
  Recipe,
  RecipeFilterField,
  RecipeIngredientFilterField,
  RecipeIngredientListResponse,
  RecipeIngredientSortField,
  RecipeListResponse,
  RecipeSortField,
  SupplierBillFilterField,
  SupplierBillListResponse,
  SupplierBillSortField,
  SupplierFilterField,
  SupplierListResponse,
  SupplierPayablesResponse,
  SupplierSortField,
  TakeawayPackaging,
} from "@/types/inventory";

import { type GridQuery, getGridSearchParams } from "@/utils/dataGrid";

export const getIngredients = cache(
  async (
    organizationSlug: string,
    query: GridQuery<IngredientFilterField, IngredientSortField> = {},
    init?: RequestInit,
    {
      labelsMissing = false,
      lowStock = false,
    }: { labelsMissing?: boolean; lowStock?: boolean } = {},
  ) => {
    const params = getGridSearchParams(query);

    if (labelsMissing) params.set("labelsMissing", "true");
    if (lowStock) params.set("lowStock", "true");

    const result = await fetcher<IngredientListResponse>(
      `/api/organizations/${organizationSlug}/ingredients?${params}`,
      init,
    );

    return {
      ingredients: Array.isArray(result.data) ? result.data : [],
      total: result.total || 0,
    };
  },
);

export const getIngredient = cache(
  async (ingredientId: string, init?: RequestInit) => {
    return fetcher<Ingredient>(`/api/ingredients/${ingredientId}`, init);
  },
);

export const getIngredientLots = cache(
  async (ingredientId: string, init?: RequestInit) =>
    fetcher<IngredientLot[]>(`/api/ingredients/${ingredientId}/lots`, init),
);

export const getIngredientLotEntriesPath = (
  organizationSlug: string,
  allStores: boolean,
) =>
  allStores
    ? "/api/ingredient-lots"
    : `/api/organizations/${organizationSlug}/ingredient-lots`;

export const getIngredientLotEntries = cache(
  async (
    organizationSlug: string,
    allStores: boolean,
    query: GridQuery<never, never> = {},
    init?: RequestInit,
  ) =>
    fetcher<IngredientLotEntryListResponse>(
      `${getIngredientLotEntriesPath(organizationSlug, allStores)}?${getGridSearchParams(query)}`,
      init,
    ),
);

export const getLotTracePath = (
  organizationSlug: string,
  lotId: string,
  scope: LotTraceScope,
  query: GridQuery<never, never>,
) =>
  `/api/organizations/${organizationSlug}/ingredient-lots/${lotId}/orders?${getGridSearchParams(query)}&scope=${scope}`;

export const getLotTrace = cache(
  async (
    organizationSlug: string,
    lotId: string,
    scope: LotTraceScope,
    query: GridQuery<never, never> = {},
    init?: RequestInit,
  ) =>
    fetcher<LotTrace>(
      getLotTracePath(organizationSlug, lotId, scope, query),
      init,
    ),
);

export const getIngredientIncidents = cache(
  async (
    organizationSlug: string,
    query: GridQuery<never, never> = {},
    init?: RequestInit,
  ) =>
    fetcher<IngredientIncidentListResponse>(
      `/api/organizations/${organizationSlug}/ingredient-incidents?${getGridSearchParams(query)}`,
      init,
    ),
);

export const getIngredientPriceHistory = cache(
  async (
    ingredientId: string,
    query: Pick<GridQuery<never, never>, "page" | "pageSize"> = {},
    init?: RequestInit,
  ) =>
    fetcher<IngredientPriceHistoryListResponse>(
      `/api/ingredients/${ingredientId}/price-history?${getGridSearchParams(query).toString()}`,
      init,
    ),
);

export const getInventoryTransactions = cache(
  async (
    ingredientId: string,
    query: GridQuery<
      InventoryTransactionFilterField,
      InventoryTransactionSortField
    > = {},
    init?: RequestInit,
  ) => {
    const result = await fetcher<InventoryTransactionListResponse>(
      `/api/ingredients/${ingredientId}/inventory-transactions?${getGridSearchParams(query).toString()}`,
      init,
    );

    return {
      transactions: Array.isArray(result.data) ? result.data : [],
      total: result.total || 0,
    };
  },
);

export const getInventoryReceipts = cache(
  async (
    organizationSlug: string,
    query: GridQuery<
      InventoryReceiptFilterField,
      InventoryReceiptSortField
    > = {},
    init?: RequestInit,
  ) => {
    const result = await fetcher<InventoryReceiptListResponse>(
      `/api/organizations/${organizationSlug}/inventory/receipts?${getGridSearchParams(query).toString()}`,
      init,
    );

    return {
      receipts: Array.isArray(result.data) ? result.data : [],
      total: result.total || 0,
    };
  },
);

export const getInventoryReceipt = cache(
  async (organizationSlug: string, receiptId: string, init?: RequestInit) =>
    fetcher<InventoryReceipt>(
      `/api/organizations/${organizationSlug}/inventory/receipts/${receiptId}`,
      init,
    ),
);

export const getInventoryTransfers = cache(
  async (
    organizationSlug: string,
    query: GridQuery<
      InventoryTransferFilterField,
      InventoryTransferSortField
    > = {},
    init?: RequestInit,
  ) => {
    const result = await fetcher<InventoryTransferListResponse>(
      `/api/organizations/${organizationSlug}/inventory/transfers?${getGridSearchParams(query).toString()}`,
      init,
    );

    return {
      transfers: Array.isArray(result.data) ? result.data : [],
      total: result.total || 0,
    };
  },
);

export const getInventoryTransfer = cache(
  async (organizationSlug: string, transferId: string, init?: RequestInit) =>
    fetcher<InventoryTransfer>(
      `/api/organizations/${organizationSlug}/inventory/transfers/${transferId}`,
      init,
    ),
);

export const getPurchaseOrders = cache(
  async (
    organizationSlug: string,
    query: GridQuery<PurchaseOrderFilterField, PurchaseOrderSortField> = {},
    init?: RequestInit,
  ) => {
    const result = await fetcher<PurchaseOrderListResponse>(
      `/api/organizations/${organizationSlug}/inventory/purchase-orders?${getGridSearchParams(query).toString()}`,
      init,
    );

    return {
      purchaseOrders: Array.isArray(result.data) ? result.data : [],
      total: result.total || 0,
    };
  },
);

export const getPurchaseOrder = cache(
  async (
    organizationSlug: string,
    purchaseOrderId: string,
    init?: RequestInit,
  ) =>
    fetcher<PurchaseOrder>(
      `/api/organizations/${organizationSlug}/inventory/purchase-orders/${purchaseOrderId}`,
      init,
    ),
);

export const getSupplierBills = cache(
  async (
    organizationSlug: string,
    query: GridQuery<SupplierBillFilterField, SupplierBillSortField> = {},
    init?: RequestInit,
  ) => {
    const result = await fetcher<SupplierBillListResponse>(
      `/api/organizations/${organizationSlug}/inventory/supplier-bills?${getGridSearchParams(query).toString()}`,
      init,
    );

    return {
      supplierBills: Array.isArray(result.data) ? result.data : [],
      total: result.total || 0,
    };
  },
);

export const getSupplierPayables = cache(
  async (organizationSlug: string, init?: RequestInit) =>
    fetcher<SupplierPayablesResponse>(
      `/api/organizations/${organizationSlug}/inventory/supplier-bills/payables`,
      init,
    ),
);

export const getSuppliers = cache(
  async (
    organizationSlug: string,
    query: GridQuery<SupplierFilterField, SupplierSortField> = {},
    init?: RequestInit,
  ) => {
    const result = await fetcher<SupplierListResponse>(
      `/api/organizations/${organizationSlug}/suppliers?${getGridSearchParams(query).toString()}`,
      init,
    );

    return {
      suppliers: Array.isArray(result.data) ? result.data : [],
      total: result.total || 0,
    };
  },
);

export const getRecipeIngredients = cache(
  async (
    recipeId: string,
    query: GridQuery<
      RecipeIngredientFilterField,
      RecipeIngredientSortField
    > = {},
    init?: RequestInit,
  ) => {
    const result = await fetcher<RecipeIngredientListResponse>(
      `/api/recipes/${recipeId}/recipe-ingredients?${getGridSearchParams(query).toString()}`,
      init,
    );

    return {
      materials: Array.isArray(result.data) ? result.data : [],
      total: result.total || 0,
    };
  },
);

export const getRecipeByMenuItem = cache(
  async (menuItemId: string, init?: RequestInit) => {
    const { recipe } = await fetcher<MenuItemRecipeDetail>(
      `/api/menu-items/${menuItemId}/recipe`,
      init,
    );

    return recipe;
  },
);

export const getRecipeByModifier = cache(
  async (
    organizationSlug: string,
    catalogModifierId: string,
    init?: RequestInit,
  ) => {
    const { recipe } = await fetcher<MenuItemRecipeDetail>(
      `/api/organizations/${organizationSlug}/catalog-modifiers/${catalogModifierId}/recipe`,
      init,
    );

    return recipe;
  },
);

export const getRecipes = cache(
  async (
    organizationSlug: string,
    query: GridQuery<RecipeFilterField, RecipeSortField> = {},
    init?: RequestInit,
  ) => {
    const params = getGridSearchParams(query);

    params.set("hasMenuItem", "false");

    const result = await fetcher<RecipeListResponse>(
      `/api/organizations/${organizationSlug}/recipes?${params}`,
      init,
    );

    return {
      recipes: Array.isArray(result.data) ? result.data : [],
      total: result.total || 0,
    };
  },
);

export const getRecipe = cache(async (recipeId: string, init?: RequestInit) =>
  fetcher<Recipe>(`/api/recipes/${recipeId}`, init),
);

export const getTakeawayPackaging = cache(
  async (organizationSlug: string, init?: RequestInit) =>
    fetcher<TakeawayPackaging[]>(
      `/api/organizations/${organizationSlug}/takeaway-packaging`,
      init,
    ),
);
