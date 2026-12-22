import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import OrganizationsSlugEcpayMerchants from ".";

import ErrorAlert from "@/components/ErrorAlert";

import type { Locale } from "@/i18n/routing";

import type {
  EcpayMerchants,
  OperatingTypeResponse,
} from "@/types/organizations";

import { fetcher, settle } from "@/utils/fetcher";
import { getFullOrganization, getSession } from "@/utils/session";

interface OrganizationsSlugEcpayMerchantsPageProps {
  params: Promise<{ locale: Locale; slug: string }>;
}

export const generateMetadata = async ({
  params,
}: OrganizationsSlugEcpayMerchantsPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tOrganizations = await getTranslations({
    locale,
    namespace: "organizations",
  });

  return { title: tOrganizations("ecpayMerchants.label") };
};

const OrganizationsSlugEcpayMerchantsPage = async ({
  params,
}: OrganizationsSlugEcpayMerchantsPageProps) => {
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

  const headers = { cookie: cookieStore.toString() };

  const [
    { data: merchants, error: merchantsError },
    { data: operatingType, error: operatingTypeError },
  ] = await Promise.all([
    settle(
      fetcher<EcpayMerchants>(`/api/organizations/${data.id}/ecpay-merchants`, {
        headers,
      }),
    ),
    settle(
      fetcher<OperatingTypeResponse>(
        `/api/organizations/${data.id}/operating-type`,
        { headers },
      ),
    ),
  ]);

  if (merchantsError || operatingTypeError) return <ErrorAlert />;

  return (
    <OrganizationsSlugEcpayMerchants
      merchants={merchants}
      operatingType={operatingType.operatingType}
      organizationId={data.id}
    />
  );
};

export default OrganizationsSlugEcpayMerchantsPage;
