import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import CompanyLegalTerms from ".";

import LegalBackButton from "../LegalBackButton";

import { buildMetadata } from "@/utils/metadata";

interface CompanyLegalTermsPageProps {
  searchParams: Promise<{ back?: string; redirectTo?: string }>;
}

export const generateMetadata = async (): Promise<Metadata> => {
  const [locale, tCompany, tMetadata] = await Promise.all([
    getLocale(),
    getTranslations("company"),
    getTranslations("metadata"),
  ]);

  return buildMetadata({
    description: tMetadata("terms.description"),
    locale,
    pathname: "/company/terms",
    title: tCompany("legal.terms.label"),
  });
};

const CompanyLegalTermsPage = async ({
  searchParams,
}: CompanyLegalTermsPageProps) => {
  const locale = await getLocale();

  return (
    <>
      <LegalBackButton searchParams={searchParams} />
      <CompanyLegalTerms locale={locale} />
    </>
  );
};

export default CompanyLegalTermsPage;
