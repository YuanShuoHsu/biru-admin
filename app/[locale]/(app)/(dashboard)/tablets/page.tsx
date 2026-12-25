import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import Tablets from ".";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import { getHref } from "@/utils/href";
import { hasRolePermission } from "@/utils/organizations";
import { getMemberRole, getSession, listOrganizations } from "@/utils/session";

interface TabletsPageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{
    code?: string | string[];
    organization?: string | string[];
  }>;
}

export const generateMetadata = async ({
  params,
}: TabletsPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tOrganizations = await getTranslations({
    locale,
    namespace: "organizations",
  });

  return { title: tOrganizations("tablets.label") };
};

const getPairableOrganizations = async () => {
  const [organizations, session] = await Promise.all([
    listOrganizations(),
    getSession(),
  ]);
  const openOrganizations = organizations.filter(({ closedAt }) => !closedAt);
  if (session?.user?.role === "admin") return openOrganizations;

  const roles = await Promise.all(
    openOrganizations.map(({ id }) => getMemberRole(id)),
  );

  return openOrganizations.filter((_, index) =>
    hasRolePermission(roles[index], { tablet: ["create"] }),
  );
};

const TabletsPage = async ({ params, searchParams }: TabletsPageProps) => {
  const [{ locale }, { code, organization }] = await Promise.all([
    params,
    searchParams,
  ]);

  const organizationSlug = [organization].flat()[0];
  const pairingCode = [code].flat()[0];

  const organizations = (await getPairableOrganizations()).filter(
    ({ slug }) => !organizationSlug || slug === organizationSlug,
  );

  if (!organizations.length) notFound();

  if (organizations.length === 1)
    redirect({
      href: getHref(`/organizations/${organizations[0].slug}/tablets`, {
        code: pairingCode,
      }),
      locale,
    });

  return <Tablets code={pairingCode} organizations={organizations} />;
};

export default TabletsPage;
