import type { Locale } from "@/i18n/routing";

interface RouteParam {
  botId: string;
  cashDeviceId: string;
  catalogItemId: string;
  catalogModifierGroupId: string;
  catalogModifierId: string;
  catalogSectionId: string;
  couponId: string;
  ingredientId: string;
  locale: Locale;
  menuItemId: string;
  modifierId: string;
  orderId: string;
  partnerCommissionPlanId: string;
  partnerId: string;
  prepaidPlanId: string;
  emailCampaignId: string;
  promotionId: string;
  recipeId: string;
  sectionId: string;
  slug: string;
  supplierId: string;
  teamId: string;
  ticketId: string;
  userId: string;
}

export type RouteParams<K extends keyof RouteParam = keyof RouteParam> =
  Readonly<Pick<RouteParam, K>>;
