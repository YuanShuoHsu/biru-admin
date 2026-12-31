import { type APIRequestContext, expect } from "@playwright/test";

import type { Ingredient, PurchaseOrder } from "@/types/inventory";

import { API_URL, getJson } from "./catalogItems";

const LANGUAGES = ["zh-TW", "zh-CN", "en", "ja", "ko"];

export const localized = (text: string) =>
  Object.fromEntries(LANGUAGES.map((language) => [language, text]));

const post = async <T>(
  request: APIRequestContext,
  path: string,
  data: object,
) => {
  const response = await request.post(`${API_URL}/api${path}`, { data });
  expect(response.ok(), await response.text()).toBe(true);

  return (await response.json()) as T;
};

export const createIngredient = (
  request: APIRequestContext,
  slug: string,
  name: string,
  fields: object = {},
) =>
  post<Ingredient>(request, `/organizations/${slug}/ingredients`, {
    eligibleQuantity: "1000",
    eligibleQuantityUnitCode: "GRM",
    inventoryLevel: "5000",
    name: localized(name),
    price: "100",
    unitCode: "GRM",
    ...fields,
  });

export const createRecipe = async (
  request: APIRequestContext,
  slug: string,
  name: string,
  ingredients: Record<string, string>,
  fields: object = {},
) => {
  const recipe = await post<{ id: string }>(
    request,
    `/organizations/${slug}/recipes`,
    { name: localized(name), ...fields },
  );
  for (const [ingredientId, requiredQuantity] of Object.entries(ingredients))
    await post(request, `/recipes/${recipe.id}/recipe-ingredients`, {
      ingredientId,
      requiredQuantity,
    });

  return recipe;
};

export const createSupplier = (
  request: APIRequestContext,
  slug: string,
  name: string,
  ingredientIds: string[] = [],
  fields: object = {},
) =>
  post<{ id: string }>(request, `/organizations/${slug}/suppliers`, {
    ingredientIds,
    name,
    ...fields,
  });

export const createPurchaseOrder = (
  request: APIRequestContext,
  slug: string,
  supplierId: string,
  ingredientId: string,
  quantity: string,
) =>
  post<PurchaseOrder>(
    request,
    `/organizations/${slug}/inventory/purchase-orders`,
    { items: [{ ingredientId, quantity }], supplierId },
  );

export const receive = (
  request: APIRequestContext,
  slug: string,
  ingredientId: string,
  packages: string,
  expiresOn: string,
) =>
  post(request, `/organizations/${slug}/inventory/receipts`, {
    items: [{ expiresOn, ingredientId, packages }],
  });

export const ingredientNamed = async (
  request: APIRequestContext,
  slug: string,
  name: string,
) => {
  const { data } = await getJson<{ data: Ingredient[] }>(
    request,
    `${API_URL}/api/organizations/${slug}/ingredients?limit=100`,
  );

  return data.find((ingredient) => ingredient.name.en === name);
};
