import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import OrganizationsSlugTaxRegistration from ".";

import ErrorAlert from "@/components/ErrorAlert";

import type { Locale } from "@/i18n/routing";

import type { TaxRegistration } from "@/types/organizations";

import { fetcher, settle } from "@/utils/fetcher";
import { hasRolePermission } from "@/utils/organizations";
import { getFullOrganization, getSession } from "@/utils/session";

interface OrganizationsSlugTaxRegistrationPageProps {
  params: Promise<{ locale: Locale; slug: string }>;
}

export const generateMetadata = async ({
  params,
}: OrganizationsSlugTaxRegistrationPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tOrganizations = await getTranslations({
    locale,
    namespace: "organizations",
  });

  return { title: tOrganizations("taxRegistration.label") };
};

const OrganizationsSlugTaxRegistrationPage = async ({
  params,
}: OrganizationsSlugTaxRegistrationPageProps) => {
  const { slug } = await params;

  const organizationSlug = decodeURIComponent(slug);

  const [{ data, error }, session, cookieStore] = await Promise.all([
    settle(getFullOrganization(organizationSlug)),
    getSession(),
    cookies(),
  ]);

  if (error?.status === 400 || error?.status === 403) notFound();
  if (error) return <ErrorAlert />;
  if (!data) notFound();

  const currentUserRole = data.members.find(
    ({ userId }) => userId === session?.user?.id,
  )?.role;
  const isPlatformAdmin = session?.user?.role === "admin";

  if (
    !isPlatformAdmin &&
    !hasRolePermission(currentUserRole, { taxRegistration: ["read"] })
  )
    notFound();

  const { data: taxRegistration, error: taxRegistrationError } = await settle(
    fetcher<TaxRegistration>(
      `/api/organizations/${organizationSlug}/tax-registration`,
      { headers: { cookie: cookieStore.toString() } },
    ),
  );

  if (taxRegistrationError || !taxRegistration) return <ErrorAlert />;

  return (
    <OrganizationsSlugTaxRegistration
      canUpdate={
        isPlatformAdmin ||
        hasRolePermission(currentUserRole, { taxRegistration: ["update"] })
      }
      organizationSlug={organizationSlug}
      taxRegistration={taxRegistration}
    />
  );
};

export default OrganizationsSlugTaxRegistrationPage;
