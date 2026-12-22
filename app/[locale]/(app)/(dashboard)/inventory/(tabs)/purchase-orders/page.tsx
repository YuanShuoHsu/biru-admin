// https://nextjs.org/docs/app/guides/streaming#status-codes

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import PurchaseOrders from ".";

import ErrorAlert from "@/components/ErrorAlert";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import { purchaseOrderStatusValues } from "@/types/api";
import type {
  PurchaseOrderStatus,
  PurchaseOrderSummary,
} from "@/types/inventory";
import type { Organization } from "@/types/organizations";

import { resolveGridSearchParams } from "@/utils/dataGrid";
import { type FetchResult, settle } from "@/utils/fetcher";
import { getPurchaseOrders } from "@/utils/inventory";
import { hasRolePermission } from "@/utils/organizations";
import { getMemberRole, getResolvedAdminOrganization } from "@/utils/session";

interface PurchaseOrdersPageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{
    filterField?: string;
    filterOperator?: string;
    filterValue?: string;
    organization?: string;
    page?: string;
    pageSize?: string;
  }>;
}

export const generateMetadata = async ({
  params,
}: PurchaseOrdersPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tInventory = await getTranslations({ locale, namespace: "inventory" });

  return { title: tInventory("purchaseOrders.label") };
};

interface PurchaseOrdersContentProps {
  canCreate: boolean;
  organization: Organization;
  page: number;
  pageSize: number;
  purchaseOrders: Promise<
    FetchResult<{ purchaseOrders: PurchaseOrderSummary[]; total: number }>
  >;
  status?: PurchaseOrderStatus;
}

const PurchaseOrdersContent = async ({
  purchaseOrders: purchaseOrdersResult,
  ...props
}: PurchaseOrdersContentProps) => {
  const { data: purchaseOrders, error: purchaseOrdersError } =
    await purchaseOrdersResult;
  if (purchaseOrdersError) return <ErrorAlert />;

  const { purchaseOrders: rows, total: rowCount } = purchaseOrders;

  return (
    <PurchaseOrders
      {...props}
      key={props.organization.slug}
      rowCount={rowCount}
      rows={rows}
    />
  );
};

const PurchaseOrdersPage = async ({
  params,
  searchParams,
}: PurchaseOrdersPageProps) => {
  const [cookieStore, { locale }, rawSearchParams] = await Promise.all([
    cookies(),
    params,
    searchParams,
  ]);

  const fetchOptions = {
    headers: { "Accept-Language": locale, cookie: cookieStore.toString() },
  };

  const organization = await getResolvedAdminOrganization(
    rawSearchParams.organization,
  );

  if (!organization) notFound();

  const { filterField, filterValue, page, pageSize, redirectParams } =
    resolveGridSearchParams({
      searchParams: rawSearchParams,
      sortFields: [],
      filterFields: ["status"],
      filterOperators: ["is"],
      organizationSlug: organization.slug,
    });

  if (redirectParams)
    redirect({
      href: `/inventory/purchase-orders?${redirectParams.toString()}`,
      locale,
    });

  const memberRole = await getMemberRole(organization.id);

  if (!hasRolePermission(memberRole, { purchasing: ["read"] })) notFound();

  const status = filterField
    ? purchaseOrderStatusValues.find((value) => value === filterValue)
    : undefined;

  const purchaseOrders = settle(
    getPurchaseOrders(
      organization.slug,
      { page, pageSize, status },
      fetchOptions,
    ),
  );

  return (
    <Suspense fallback={<PurchaseOrders loading />}>
      <PurchaseOrdersContent
        canCreate={
          !organization.closedAt &&
          hasRolePermission(memberRole, { purchasing: ["create"] })
        }
        organization={organization}
        page={page}
        pageSize={pageSize}
        purchaseOrders={purchaseOrders}
        status={status}
      />
    </Suspense>
  );
};

export default PurchaseOrdersPage;
