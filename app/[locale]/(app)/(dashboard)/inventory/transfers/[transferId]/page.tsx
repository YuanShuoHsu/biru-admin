import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import InventoryTransferDetail from ".";

import ErrorAlert from "@/components/ErrorAlert";

import type { Locale } from "@/i18n/routing";

import { isMissingResource, settle } from "@/utils/fetcher";
import { getInventoryTransfer } from "@/utils/inventory";
import { hasRolePermission } from "@/utils/organizations";
import { getMemberRole, getResolvedAdminOrganization } from "@/utils/session";

interface InventoryTransferDetailPageProps {
  params: Promise<{ locale: Locale; transferId: string }>;
  searchParams: Promise<{ organization?: string }>;
}

export const generateMetadata = async ({
  params,
}: InventoryTransferDetailPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tInventory = await getTranslations({ locale, namespace: "inventory" });

  return { title: tInventory("transfers.items.label") };
};

const InventoryTransferDetailPage = async ({
  params,
  searchParams,
}: InventoryTransferDetailPageProps) => {
  const [cookieStore, { locale, transferId }, rawSearchParams] =
    await Promise.all([cookies(), params, searchParams]);

  const fetchOptions = {
    headers: { "Accept-Language": locale, cookie: cookieStore.toString() },
  };

  const organization = await getResolvedAdminOrganization(
    rawSearchParams.organization,
  );
  if (!organization) notFound();

  const memberRole = await getMemberRole(organization.id);

  if (!hasRolePermission(memberRole, { inventoryTransaction: ["read"] }))
    notFound();

  const { data: transfer, error: transferError } = await settle(
    getInventoryTransfer(organization.slug, transferId, fetchOptions),
  );
  if (isMissingResource(transferError)) notFound();
  if (transferError) return <ErrorAlert />;

  return (
    <InventoryTransferDetail
      canCreate={
        !organization.closedAt &&
        hasRolePermission(memberRole, { inventoryTransaction: ["create"] })
      }
      canViewPurchasing={hasRolePermission(memberRole, {
        purchasing: ["read"],
      })}
      currency={organization.currency}
      organizationSlug={organization.slug}
      transfer={transfer}
    />
  );
};

export default InventoryTransferDetailPage;
