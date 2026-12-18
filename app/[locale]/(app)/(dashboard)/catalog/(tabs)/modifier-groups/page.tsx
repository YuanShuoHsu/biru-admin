import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import CatalogModifierGroups from ".";

import type { Locale } from "@/i18n/routing";

import { getSession } from "@/utils/session";

interface CatalogModifierGroupsPageProps {
  params: Promise<{ locale: Locale }>;
}

export const generateMetadata = async ({
  params,
}: CatalogModifierGroupsPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tCatalog = await getTranslations({ locale, namespace: "catalog" });

  return { title: tCatalog("modifierGroups.label") };
};

const CatalogModifierGroupsPage = async () => {
  const session = await getSession();

  if (session?.user?.role !== "admin") notFound();

  return <CatalogModifierGroups />;
};

export default CatalogModifierGroupsPage;
