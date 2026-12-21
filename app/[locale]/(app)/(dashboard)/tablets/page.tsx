import { notFound } from "next/navigation";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import { getResolvedAdminOrganization } from "@/utils/session";

interface TabletsPageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{
    code?: string | string[];
    organization?: string | string[];
  }>;
}

const TabletsPage = async ({ params, searchParams }: TabletsPageProps) => {
  const [{ locale }, { code, organization }] = await Promise.all([
    params,
    searchParams,
  ]);

  const resolvedOrganization = await getResolvedAdminOrganization(
    [organization].flat()[0],
  );

  if (!resolvedOrganization) notFound();

  const pairingCode = [code].flat()[0];

  redirect({
    href: {
      pathname: `/organizations/${resolvedOrganization.slug}/tablets`,
      query: pairingCode ? { code: pairingCode } : {},
    },
    locale,
  });
};

export default TabletsPage;
