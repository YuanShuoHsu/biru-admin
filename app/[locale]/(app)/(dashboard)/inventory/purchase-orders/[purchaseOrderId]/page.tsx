import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import PurchaseOrderDetail from ".";

import ErrorAlert from "@/components/ErrorAlert";

import type { Locale } from "@/i18n/routing";

import { isMissingResource, settle } from "@/utils/fetcher";
import { getPurchaseOrder } from "@/utils/inventory";
import { hasRolePermission } from "@/utils/organizations";
import { getMemberRole, getResolvedAdminOrganization } from "@/utils/session";

interface PurchaseOrderDetailPageProps {
  params: Promise<{ locale: Locale; purchaseOrderId: string }>;
  searchParams: Promise<{ organization?: string }>;
}

export const generateMetadata = async ({
  params,
}: PurchaseOrderDetailPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tInventory = await getTranslations({ locale, namespace: "inventory" });

  return { title: tInventory("purchaseOrders.items.label") };
};

const PurchaseOrderDetailPage = async ({
  params,
  searchParams,
}: PurchaseOrderDetailPageProps) => {
  const [cookieStore, { locale, purchaseOrderId }, rawSearchParams] =
    await Promise.all([cookies(), params, searchParams]);

  const fetchOptions = {
    headers: { "Accept-Language": locale, cookie: cookieStore.toString() },
  };

  const organization = await getResolvedAdminOrganization(
    rawSearchParams.organization,
  );
  if (!organization) notFound();

  const memberRole = await getMemberRole(organization.id);

  if (!hasRolePermission(memberRole, { purchasing: ["read"] })) notFound();

  const { data: purchaseOrder, error: purchaseOrderError } = await settle(
    getPurchaseOrder(organization.slug, purchaseOrderId, fetchOptions),
  );
  if (isMissingResource(purchaseOrderError)) notFound();
  if (purchaseOrderError) return <ErrorAlert />;

  return (
    <PurchaseOrderDetail
      canDelete={
        !organization.closedAt &&
        hasRolePermission(memberRole, { purchasing: ["delete"] })
      }
      canUpdateInventory={
        !organization.closedAt &&
        hasRolePermission(memberRole, {
          inventory: ["update"],
        })
      }
      canUpdate={
        !organization.closedAt &&
        hasRolePermission(memberRole, { purchasing: ["update"] })
      }
      organizationSlug={organization.slug}
      purchaseOrder={purchaseOrder}
    />
  );
};

export default PurchaseOrderDetailPage;
