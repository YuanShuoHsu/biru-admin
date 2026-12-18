import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import CompanyLegalPrivacy from ".";

import LegalBackButton from "../LegalBackButton";

import { buildMetadata } from "@/utils/metadata";

interface CompanyLegalPrivacyPageProps {
  searchParams: Promise<{ back?: string; redirectTo?: string }>;
}

export const generateMetadata = async (): Promise<Metadata> => {
  const [locale, tCompany, tMetadata] = await Promise.all([
    getLocale(),
    getTranslations("company"),
    getTranslations("metadata"),
  ]);

  return buildMetadata({
    description: tMetadata("privacy.description"),
    locale,
    pathname: "/company/privacy",
    title: tCompany("legal.privacy.label"),
  });
};

const CompanyLegalPrivacyPage = async ({
  searchParams,
}: CompanyLegalPrivacyPageProps) => {
  const locale = await getLocale();

  return (
    <>
      <LegalBackButton searchParams={searchParams} />
      <CompanyLegalPrivacy locale={locale} />
    </>
  );
};

export default CompanyLegalPrivacyPage;
