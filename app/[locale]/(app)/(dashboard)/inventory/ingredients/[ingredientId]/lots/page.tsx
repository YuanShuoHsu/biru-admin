// https://nextjs.org/docs/app/guides/streaming#status-codes

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import IngredientLots from ".";

import ErrorAlert from "@/components/ErrorAlert";

import type { Locale } from "@/i18n/routing";

import type { Ingredient, IngredientLot } from "@/types/inventory";

import { type FetchResult, isMissingResource, settle } from "@/utils/fetcher";
import { getIngredient, getIngredientLots } from "@/utils/inventory";
import { hasRolePermission } from "@/utils/organizations";
import { getAdminOrganization, getMemberRole } from "@/utils/session";

interface IngredientLotsPageProps {
  params: Promise<{ ingredientId: string; locale: Locale }>;
  searchParams: Promise<{ organization?: string }>;
}

export const generateMetadata = async ({
  params,
}: IngredientLotsPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tInventory = await getTranslations({ locale, namespace: "inventory" });

  return { title: tInventory("lots.label") };
};

interface IngredientLotsContentProps {
  canHoldLot: boolean;
  canOpenPackage: boolean;
  canResolveHold: boolean;
  canViewPurchasing: boolean;
  ingredient: Ingredient;
  lots: Promise<FetchResult<IngredientLot[]>>;
  organizationSlug: string;
}

const IngredientLotsContent = async ({
  lots: lotsResult,
  ...props
}: IngredientLotsContentProps) => {
  const { data: lots, error: lotsError } = await lotsResult;
  if (lotsError) return <ErrorAlert />;

  return <IngredientLots {...props} lots={lots} />;
};

const IngredientLotsPage = async ({
  params,
  searchParams,
}: IngredientLotsPageProps) => {
  const [cookieStore, { ingredientId }, rawSearchParams] = await Promise.all([
    cookies(),
    params,
    searchParams,
  ]);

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

  const canRecordTransaction =
    !organization.closedAt &&
    hasRolePermission(memberRole, {
      inventoryTransaction: ["create"],
    });
  const canResolveHold =
    !organization.closedAt &&
    hasRolePermission(memberRole, { inventory: ["update"] });
  const canViewPurchasing = hasRolePermission(memberRole, {
    purchasing: ["read"],
  });

  const lots = settle(getIngredientLots(ingredientId, fetchOptions));

  return (
    <Suspense fallback={<IngredientLots loading />}>
      <IngredientLotsContent
        canHoldLot={canRecordTransaction}
        canOpenPackage={canRecordTransaction}
        canResolveHold={canResolveHold}
        canViewPurchasing={canViewPurchasing}
        ingredient={ingredient}
        lots={lots}
        organizationSlug={organization.slug}
      />
    </Suspense>
  );
};

export default IngredientLotsPage;
