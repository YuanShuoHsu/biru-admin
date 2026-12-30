import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import OrganizationsSlugDeliveryPlatforms from ".";

import ErrorAlert from "@/components/ErrorAlert";

import type { Locale } from "@/i18n/routing";

import type { DeliveryPlatformStore } from "@/types/organizations";

import { fetcher, settle } from "@/utils/fetcher";
import { getFullOrganization, getSession } from "@/utils/session";

interface OrganizationsSlugDeliveryPlatformsPageProps {
  params: Promise<{ locale: Locale; slug: string }>;
}

export const generateMetadata = async ({
  params,
}: OrganizationsSlugDeliveryPlatformsPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tOrganizations = await getTranslations({
    locale,
    namespace: "organizations",
  });

  return { title: tOrganizations("deliveryPlatforms.label") };
};

const OrganizationsSlugDeliveryPlatformsPage = async ({
  params,
}: OrganizationsSlugDeliveryPlatformsPageProps) => {
  const { slug } = await params;

  const [{ data, error }, session, cookieStore] = await Promise.all([
    settle(getFullOrganization(decodeURIComponent(slug))),
    getSession(),
    cookies(),
  ]);

  if (session?.user?.role !== "admin") notFound();
  if (error?.status === 400 || error?.status === 403) notFound();
  if (error) return <ErrorAlert />;
  if (!data) notFound();

  const { data: stores, error: storesError } = await settle(
    fetcher<DeliveryPlatformStore[]>(
      `/api/organizations/${data.id}/delivery-platforms`,
      { headers: { cookie: cookieStore.toString() } },
    ),
  );

  if (storesError) return <ErrorAlert />;
  if (!stores.length) notFound();

  return (
    <OrganizationsSlugDeliveryPlatforms
      organizationId={data.id}
      stores={stores}
    />
  );
};

export default OrganizationsSlugDeliveryPlatformsPage;
