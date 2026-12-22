import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import OrdersKitchen from ".";

import ErrorAlert from "@/components/ErrorAlert";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import { settle } from "@/utils/fetcher";
import { getHref } from "@/utils/href";
import { getKitchenStationCookieName } from "@/utils/kitchenStation";
import { getAdminKitchenOrders } from "@/utils/orders";
import { getResolvedAdminOrganization } from "@/utils/session";

interface OrdersKitchenPageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{
    organization?: string;
    stationId?: string;
  }>;
}

export const generateMetadata = async ({
  params,
}: OrdersKitchenPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tOrders = await getTranslations({ locale, namespace: "orders" });

  return { title: tOrders("kitchen.title") };
};

const OrdersKitchenPage = async ({
  params,
  searchParams,
}: OrdersKitchenPageProps) => {
  const [cookieStore, { locale }, { organization, stationId }] =
    await Promise.all([cookies(), params, searchParams]);

  const fetchOptions = { headers: { cookie: cookieStore.toString() } };

  const selectedOrganization = await getResolvedAdminOrganization(organization);
  if (!selectedOrganization) notFound();

  const rememberedStationId = cookieStore.get(
    getKitchenStationCookieName(selectedOrganization.id),
  )?.value;

  if (
    organization !== selectedOrganization.slug ||
    (!stationId && rememberedStationId)
  )
    redirect({
      href: getHref("/orders/kitchen", {
        organization: selectedOrganization.slug,
        stationId: rememberedStationId,
      }),
      locale,
    });

  const { data: orders, error } = await settle(
    getAdminKitchenOrders(selectedOrganization.slug, stationId, fetchOptions),
  );
  if (error) return <ErrorAlert />;

  return (
    // https://next-intl.dev/docs/usage/configuration#now
    <NextIntlClientProvider now={new Date()}>
      <OrdersKitchen
        orders={orders}
        organization={selectedOrganization}
        stationId={stationId}
      />
    </NextIntlClientProvider>
  );
};

export default OrdersKitchenPage;
