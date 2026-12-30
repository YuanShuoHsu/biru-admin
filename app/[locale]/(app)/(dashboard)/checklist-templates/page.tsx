import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import type { Locale } from "@/i18n/routing";

import { getSession } from "@/utils/session";

import ChecklistTemplates from "@/app/[locale]/(app)/(dashboard)/checklists/(tabs)/templates";

interface BrandChecklistTemplatesPageProps {
  params: Promise<{ locale: Locale }>;
}

export const generateMetadata = async ({
  params,
}: BrandChecklistTemplatesPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tChecklists = await getTranslations({
    locale,
    namespace: "checklists",
  });

  return { title: tChecklists("templates.brand.label") };
};

const BrandChecklistTemplatesPage = async () => {
  const session = await getSession();
  if (session?.user?.role !== "admin") notFound();

  return <ChecklistTemplates />;
};

export default BrandChecklistTemplatesPage;
