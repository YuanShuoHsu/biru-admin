import { cache } from "react";

import { fetcher } from "./fetcher";

import type {
  Ingredient,
  IngredientFilterField,
  IngredientListResponse,
  IngredientLot,
  IngredientPriceHistoryListResponse,
  IngredientSortField,
  InventoryReceipt,
  InventoryReceiptFilterField,
  InventoryReceiptListResponse,
  InventoryReceiptSortField,
  InventoryTransactionFilterField,
  InventoryTransactionListResponse,
  InventoryTransactionSortField,
  MenuItemRecipeDetail,
  PurchaseOrder,
  PurchaseOrderListResponse,
  PurchaseOrderStatus,
  Recipe,
  RecipeFilterField,
  RecipeIngredientFilterField,
  RecipeIngredientListResponse,
  RecipeIngredientSortField,
  RecipeListResponse,
  RecipeSortField,
  SupplierFilterField,
  SupplierListResponse,
  SupplierSortField,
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

export const getPurchaseOrdersPath = (
  organizationSlug: string,
  {
    status,
    ...query
  }: Pick<GridQuery<never, never>, "page" | "pageSize"> & {
    status?: PurchaseOrderStatus;
  },
) => {
  const params = getGridSearchParams(query);

  if (status) params.set("status", status);

  return `/api/organizations/${organizationSlug}/inventory/purchase-orders?${params}`;
};

export const getPurchaseOrders = cache(
  async (
    organizationSlug: string,
    query: Parameters<typeof getPurchaseOrdersPath>[1] = {},
    init?: RequestInit,
  ) => {
    const result = await fetcher<PurchaseOrderListResponse>(
      getPurchaseOrdersPath(organizationSlug, query),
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
