// https://nextjs.org/docs/app/guides/streaming#status-codes

import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import ErrorAlert from "@/components/ErrorAlert";
import RecipeIngredientsPage, {
  generateRecipeIngredientsMetadata,
  type RecipeIngredientsSearchParams,
} from "@/components/RecipeIngredientsPage";

import type { Locale } from "@/i18n/routing";

import { settle } from "@/utils/fetcher";
import { getRecipeByModifier } from "@/utils/inventory";
import { getAdminStoreCatalogModifiers } from "@/utils/menus";
import { getMemberRole, getResolvedAdminOrganization } from "@/utils/session";

interface ModifierRecipeIngredientsPageProps {
  params: Promise<{
    locale: Locale;
    modifierId: string;
    recipeId: string;
  }>;
  searchParams: Promise<RecipeIngredientsSearchParams>;
}

export const generateMetadata = generateRecipeIngredientsMetadata;

const ModifierRecipeIngredientsPage = async ({
  params,
  searchParams,
}: ModifierRecipeIngredientsPageProps) => {
  const [cookieStore, { locale, modifierId, recipeId }, rawSearchParams] =
    await Promise.all([cookies(), params, searchParams]);

  const fetchOptions = {
    headers: { "Accept-Language": locale, cookie: cookieStore.toString() },
  };
  const { data: organization, error: organizationError } = await settle(
    getResolvedAdminOrganization(rawSearchParams.organization),
  );
  if (organizationError) return <ErrorAlert />;
  if (!organization) notFound();

  const { data: modifiers, error: modifiersError } = await settle(
    getAdminStoreCatalogModifiers(organization.slug, fetchOptions),
  );
  if (modifiersError) return <ErrorAlert />;

  const modifier = modifiers.find(({ id }) => id === modifierId);
  if (!modifier) notFound();

  const [, { data: recipe, error: recipeError }] = await Promise.all([
    getMemberRole(organization.id),
    settle(getRecipeByModifier(organization.slug, modifierId, fetchOptions)),
  ]);
  if (recipeError) return <ErrorAlert />;

  if (recipe?.id !== recipeId) notFound();

  return (
    <RecipeIngredientsPage
      fetchOptions={fetchOptions}
      href={`/menus/modifiers/${modifierId}/ingredients/${recipeId}`}
      locale={locale}
      organization={organization}
      priceCurrency={modifier.priceCurrency}
      recipe={recipe}
      searchParams={rawSearchParams}
    />
  );
};

export default ModifierRecipeIngredientsPage;
