import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import InventoryReceiptDetail from ".";

import ErrorAlert from "@/components/ErrorAlert";

import type { Locale } from "@/i18n/routing";

import { isMissingResource, settle } from "@/utils/fetcher";
import { getInventoryReceipt } from "@/utils/inventory";
import { hasRolePermission } from "@/utils/organizations";
import { getMemberRole, getResolvedAdminOrganization } from "@/utils/session";

interface InventoryReceiptDetailPageProps {
  params: Promise<{ locale: Locale; receiptId: string }>;
  searchParams: Promise<{ organization?: string }>;
}

export const generateMetadata = async ({
  params,
}: InventoryReceiptDetailPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tInventory = await getTranslations({ locale, namespace: "inventory" });

  return { title: tInventory("receipts.items.label") };
};

const InventoryReceiptDetailPage = async ({
  params,
  searchParams,
}: InventoryReceiptDetailPageProps) => {
  const [cookieStore, { locale, receiptId }, rawSearchParams] =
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

  const { data: receipt, error: receiptError } = await settle(
    getInventoryReceipt(organization.slug, receiptId, fetchOptions),
  );
  if (isMissingResource(receiptError)) notFound();
  if (receiptError) return <ErrorAlert />;

  return (
    <InventoryReceiptDetail
      canViewPurchasing={hasRolePermission(memberRole, {
        purchasing: ["read"],
      })}
      currency={organization.currency}
      organizationSlug={organization.slug}
      receipt={receipt}
    />
  );
};

export default InventoryReceiptDetailPage;
