import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import CatalogSections from ".";

import type { Locale } from "@/i18n/routing";

import { getSession } from "@/utils/session";

interface CatalogSectionsPageProps {
  params: Promise<{ locale: Locale }>;
}

export const generateMetadata = async ({
  params,
}: CatalogSectionsPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tCatalog = await getTranslations({ locale, namespace: "catalog" });

  return { title: tCatalog("sections.label") };
};

const CatalogSectionsPage = async () => {
  const session = await getSession();

  if (session?.user?.role !== "admin") notFound();

  return <CatalogSections />;
};

export default CatalogSectionsPage;
