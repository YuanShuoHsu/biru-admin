// https://nextjs.org/docs/app/guides/streaming#status-codes

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import BoundRecipe from "@/components/BoundRecipe";

import ErrorAlert from "@/components/ErrorAlert";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import type { StoreCatalogModifier } from "@/types/catalog";
import type { Recipe } from "@/types/inventory";
import type { Organization } from "@/types/organizations";

import { type FetchResult, settle } from "@/utils/fetcher";
import { getHref } from "@/utils/href";
import { getRecipeByModifier } from "@/utils/inventory";
import { getAdminStoreCatalogModifiers } from "@/utils/menus";
import { hasRolePermission } from "@/utils/organizations";
import { getMemberRole, getResolvedAdminOrganization } from "@/utils/session";

interface ModifierRecipePageProps {
  params: Promise<{
    locale: Locale;
    modifierId: string;
  }>;
  searchParams: Promise<{ organization?: string }>;
}

export const generateMetadata = async ({
  params,
}: ModifierRecipePageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tInventory = await getTranslations({ locale, namespace: "inventory" });

  return { title: tInventory("recipes.label") };
};

interface ModifierRecipeContentProps {
  canCreate: boolean;
  canViewAuditLog: boolean;
  canViewPurchasing: boolean;
  canWrite: boolean;
  modifier: StoreCatalogModifier;
  organization: Organization;
  recipe: Promise<FetchResult<Recipe | null>>;
}

const ModifierRecipeContent = async ({
  recipe: recipeResult,
  ...props
}: ModifierRecipeContentProps) => {
  const { data: recipe, error: recipeError } = await recipeResult;
  if (recipeError) return <ErrorAlert />;

  return <BoundRecipe {...props} recipe={recipe} />;
};

const ModifierRecipePage = async ({
  params,
  searchParams,
}: ModifierRecipePageProps) => {
  const [cookieStore, { locale, modifierId }, rawSearchParams] =
    await Promise.all([cookies(), params, searchParams]);

  const fetchOptions = { headers: { cookie: cookieStore.toString() } };
  const { data: organization, error: organizationError } = await settle(
    getResolvedAdminOrganization(rawSearchParams.organization),
  );
  if (organizationError) return <ErrorAlert />;
  if (!organization) notFound();

  if (rawSearchParams.organization !== organization.slug)
    redirect({
      href: getHref(`/menus/modifiers/${modifierId}/ingredients`, {
        organization: organization.slug,
      }),
      locale,
    });

  const { data: modifiers, error: modifiersError } = await settle(
    getAdminStoreCatalogModifiers(organization.slug, fetchOptions),
  );
  if (modifiersError) return <ErrorAlert />;

  const modifier = modifiers.find(({ id }) => id === modifierId);
  if (!modifier) notFound();

  const recipe = settle(
    getRecipeByModifier(organization.slug, modifierId, fetchOptions),
  );
  const memberRole = await getMemberRole(organization.id);

  const canCreate =
    !organization.closedAt &&
    hasRolePermission(memberRole, {
      inventory: ["create"],
    });
  const canViewAuditLog = hasRolePermission(memberRole, {
    auditLog: ["read"],
  });
  const canViewPurchasing = hasRolePermission(memberRole, {
    purchasing: ["read"],
  });
  const canWrite =
    !organization.closedAt &&
    hasRolePermission(memberRole, {
      inventory: ["update"],
    });

  return (
    <Suspense fallback={<BoundRecipe loading />}>
      <ModifierRecipeContent
        canCreate={canCreate}
        canViewAuditLog={canViewAuditLog}
        canViewPurchasing={canViewPurchasing}
        canWrite={canWrite}
        modifier={modifier}
        organization={organization}
        recipe={recipe}
      />
    </Suspense>
  );
};

export default ModifierRecipePage;
