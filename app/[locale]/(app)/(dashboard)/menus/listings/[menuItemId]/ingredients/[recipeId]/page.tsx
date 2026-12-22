// https://nextjs.org/docs/app/guides/streaming#status-codes

import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import ErrorAlert from "@/components/ErrorAlert";
import RecipeIngredientsPage, {
  generateRecipeIngredientsMetadata,
  type RecipeIngredientsSearchParams,
} from "@/components/RecipeIngredientsPage";

import type { Locale } from "@/i18n/routing";

import { isMissingResource, settle } from "@/utils/fetcher";
import { getRecipeByMenuItem } from "@/utils/inventory";
import { getAdminMenu, getAdminMenuItem } from "@/utils/menus";
import { getAdminOrganization, getMemberRole } from "@/utils/session";

interface MenuItemRecipeIngredientsPageProps {
  params: Promise<{
    locale: Locale;
    menuItemId: string;
    recipeId: string;
  }>;
  searchParams: Promise<RecipeIngredientsSearchParams>;
}

export const generateMetadata = generateRecipeIngredientsMetadata;

const MenuItemRecipeIngredientsPage = async ({
  params,
  searchParams,
}: MenuItemRecipeIngredientsPageProps) => {
  const [cookieStore, { locale, menuItemId, recipeId }, rawSearchParams] =
    await Promise.all([cookies(), params, searchParams]);

  const fetchOptions = {
    headers: { "Accept-Language": locale, cookie: cookieStore.toString() },
  };
  const { data: menuItem, error: menuItemError } = await settle(
    getAdminMenuItem(menuItemId, fetchOptions),
  );
  if (isMissingResource(menuItemError)) notFound();
  if (menuItemError) return <ErrorAlert />;

  const { data: menu, error: menuError } = await settle(
    getAdminMenu(menuItem.menuId, fetchOptions),
  );
  if (isMissingResource(menuError)) notFound();
  if (menuError) return <ErrorAlert />;

  const selectedOrganization = await getAdminOrganization(
    menu.organizationId,
    rawSearchParams.organization,
  );
  if (!selectedOrganization) notFound();

  const [, { data: recipe, error: recipeError }] = await Promise.all([
    getMemberRole(selectedOrganization.id),
    settle(getRecipeByMenuItem(menuItemId, fetchOptions)),
  ]);
  if (recipeError) return <ErrorAlert />;

  if (recipe?.id !== recipeId) notFound();

  return (
    <RecipeIngredientsPage
      fetchOptions={fetchOptions}
      href={`/menus/listings/${menuItemId}/ingredients/${recipeId}`}
      locale={locale}
      organization={selectedOrganization}
      priceCurrency={menuItem.offer?.priceCurrency}
      recipe={recipe}
      searchParams={rawSearchParams}
    />
  );
};

export default MenuItemRecipeIngredientsPage;
