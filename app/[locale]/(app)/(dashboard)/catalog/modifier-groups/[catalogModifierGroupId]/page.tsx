import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import CatalogModifiers from ".";

import type { Locale } from "@/i18n/routing";

import { getSession } from "@/utils/session";

interface CatalogModifiersPageProps {
  params: Promise<{ catalogModifierGroupId: string; locale: Locale }>;
}

export const generateMetadata = async ({
  params,
}: CatalogModifiersPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tCatalog = await getTranslations({ locale, namespace: "catalog" });

  return { title: tCatalog("modifiers.label") };
};

const CatalogModifiersPage = async ({ params }: CatalogModifiersPageProps) => {
  const [session, { catalogModifierGroupId }] = await Promise.all([
    getSession(),
    params,
  ]);

  if (session?.user?.role !== "admin") notFound();

  return <CatalogModifiers catalogModifierGroupId={catalogModifierGroupId} />;
};

export default CatalogModifiersPage;
