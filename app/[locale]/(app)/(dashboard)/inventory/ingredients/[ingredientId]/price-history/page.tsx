// https://nextjs.org/docs/app/guides/streaming#status-codes

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import IngredientPriceHistory from ".";

import ErrorAlert from "@/components/ErrorAlert";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import type {
  Ingredient,
  IngredientPriceHistoryListResponse,
} from "@/types/inventory";

import { resolveGridSearchParams } from "@/utils/dataGrid";
import { type FetchResult, isMissingResource, settle } from "@/utils/fetcher";
import { getIngredient, getIngredientPriceHistory } from "@/utils/inventory";
import { hasRolePermission } from "@/utils/organizations";
import { getAdminOrganization, getMemberRole } from "@/utils/session";

interface IngredientPriceHistoryPageProps {
  params: Promise<{ ingredientId: string; locale: Locale }>;
  searchParams: Promise<{
    organization?: string;
    page?: string;
    pageSize?: string;
  }>;
}

export const generateMetadata = async ({
  params,
}: IngredientPriceHistoryPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tInventory = await getTranslations({ locale, namespace: "inventory" });

  return { title: tInventory("priceHistory.label") };
};

interface IngredientPriceHistoryContentProps {
  canViewImpact: boolean;
  history: Promise<FetchResult<IngredientPriceHistoryListResponse>>;
  ingredient: Ingredient;
  organizationSlug: string;
  page: number;
  pageSize: number;
}

const IngredientPriceHistoryContent = async ({
  history: historyResult,
  organizationSlug,
  ...props
}: IngredientPriceHistoryContentProps) => {
  const { data: history, error: historyError } = await historyResult;
  if (historyError) return <ErrorAlert />;

  return (
    <IngredientPriceHistory
      {...props}
      key={organizationSlug}
      rowCount={history.total}
      rows={history.data}
    />
  );
};

const IngredientPriceHistoryPage = async ({
  params,
  searchParams,
}: IngredientPriceHistoryPageProps) => {
  const [cookieStore, { ingredientId, locale }, rawSearchParams] =
    await Promise.all([cookies(), params, searchParams]);

  const fetchOptions = { headers: { cookie: cookieStore.toString() } };

  const { data: ingredient, error: ingredientError } = await settle(
    getIngredient(ingredientId, fetchOptions),
  );
  if (isMissingResource(ingredientError)) notFound();
  if (ingredientError) return <ErrorAlert />;

  const organization = await getAdminOrganization(
    ingredient.organizationId,
    rawSearchParams.organization,
  );
  if (!organization) notFound();

  const memberRole = await getMemberRole(organization.id);

  const canViewImpact = hasRolePermission(memberRole, {
    operatingCost: ["read"],
  });
  const canViewPurchasing = hasRolePermission(memberRole, {
    purchasing: ["read"],
  });

  if (!canViewPurchasing) notFound();

  const { page, pageSize, redirectParams } = resolveGridSearchParams({
    searchParams: rawSearchParams,
    sortFields: [],
    filterFields: [],
    filterOperators: [],
    organizationSlug: organization.slug,
  });

  if (redirectParams)
    redirect({
      href: `/inventory/ingredients/${ingredientId}/price-history?${redirectParams.toString()}`,
      locale,
    });

  const history = settle(
    getIngredientPriceHistory(ingredientId, { page, pageSize }, fetchOptions),
  );

  return (
    <Suspense fallback={<IngredientPriceHistory loading />}>
      <IngredientPriceHistoryContent
        canViewImpact={canViewImpact}
        history={history}
        ingredient={ingredient}
        organizationSlug={organization.slug}
        page={page}
        pageSize={pageSize}
      />
    </Suspense>
  );
};

export default IngredientPriceHistoryPage;
