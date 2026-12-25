import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import CatalogSectionItems from ".";

import type { Locale } from "@/i18n/routing";

import { getSession } from "@/utils/session";

interface CatalogSectionItemsPageProps {
  params: Promise<{ catalogSectionId: string; locale: Locale }>;
}

export const generateMetadata = async ({
  params,
}: CatalogSectionItemsPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tCatalog = await getTranslations({ locale, namespace: "catalog" });

  return { title: tCatalog("items.label") };
};

const CatalogSectionItemsPage = async ({
  params,
}: CatalogSectionItemsPageProps) => {
  const [session, { catalogSectionId }] = await Promise.all([
    getSession(),
    params,
  ]);

  if (session?.user?.role !== "admin") notFound();

  return <CatalogSectionItems catalogSectionId={catalogSectionId} />;
};

export default CatalogSectionItemsPage;
