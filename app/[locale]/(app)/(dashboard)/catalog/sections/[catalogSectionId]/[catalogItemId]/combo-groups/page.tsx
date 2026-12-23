import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import CatalogItemComboGroups from ".";

import type { Locale } from "@/i18n/routing";

import { getSession } from "@/utils/session";

interface CatalogItemComboGroupsPageProps {
  params: Promise<{ catalogItemId: string; locale: Locale }>;
}

export const generateMetadata = async ({
  params,
}: CatalogItemComboGroupsPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tCatalog = await getTranslations({ locale, namespace: "catalog" });

  return { title: tCatalog("comboGroups.label") };
};

const CatalogItemComboGroupsPage = async ({
  params,
}: CatalogItemComboGroupsPageProps) => {
  const [session, { catalogItemId }] = await Promise.all([
    getSession(),
    params,
  ]);

  if (session?.user?.role !== "admin") notFound();

  return <CatalogItemComboGroups catalogItemId={catalogItemId} />;
};

export default CatalogItemComboGroupsPage;
