// https://nextjs.org/docs/app/guides/streaming#status-codes

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import InventoryReceipts from ".";

import ErrorAlert from "@/components/ErrorAlert";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import {
  filterOperatorValues,
  inventoryReceiptFilterFieldValues,
  inventoryReceiptSortFieldValues,
} from "@/types/api";
import type { FilterOperator, SortDirection } from "@/types/dataGrid";
import type {
  InventoryReceiptFilterField,
  InventoryReceiptSortField,
  InventoryReceiptSummary,
} from "@/types/inventory";
import type { Organization } from "@/types/organizations";

import { resolveGridSearchParams } from "@/utils/dataGrid";
import { type FetchResult, settle } from "@/utils/fetcher";
import { getInventoryReceipts } from "@/utils/inventory";
import { hasRolePermission } from "@/utils/organizations";
import { getMemberRole, getResolvedAdminOrganization } from "@/utils/session";

interface InventoryReceiptsPageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{
    filterField?: string;
    filterOperator?: string;
    filterValue?: string;
    organization?: string;
    page?: string;
    pageSize?: string;
    quickFilterValue?: string;
    sortBy?: string;
    sortDirection?: string;
  }>;
}

export const generateMetadata = async ({
  params,
}: InventoryReceiptsPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tInventory = await getTranslations({ locale, namespace: "inventory" });

  return { title: tInventory("receipts.label") };
};

interface InventoryReceiptsContentProps {
  canCreate: boolean;
  canUpdateInventory: boolean;
  canViewPurchasing: boolean;
  filterField?: InventoryReceiptFilterField;
  filterOperator?: FilterOperator;
  filterValue?: string;
  organization: Organization;
  page: number;
  pageSize: number;
  quickFilterValue?: string;
  receipts: Promise<
    FetchResult<{ receipts: InventoryReceiptSummary[]; total: number }>
  >;
  sortBy?: InventoryReceiptSortField;
  sortDirection?: SortDirection;
}

const InventoryReceiptsContent = async ({
  receipts: receiptsResult,
  ...props
}: InventoryReceiptsContentProps) => {
  const { data: receipts, error: receiptsError } = await receiptsResult;
  if (receiptsError) return <ErrorAlert />;

  const { receipts: rows, total: rowCount } = receipts;

  return (
    <InventoryReceipts
      {...props}
      key={props.organization.slug}
      rowCount={rowCount}
      rows={rows}
    />
  );
};

const InventoryReceiptsPage = async ({
  params,
  searchParams,
}: InventoryReceiptsPageProps) => {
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

  const {
    filterField,
    filterOperator,
    filterValue,
    page,
    pageSize,
    quickFilterValue,
    redirectParams,
    sortBy,
    sortDirection,
  } = resolveGridSearchParams({
    searchParams: rawSearchParams,
    sortFields: inventoryReceiptSortFieldValues,
    filterFields: inventoryReceiptFilterFieldValues,
    filterOperators: filterOperatorValues,
    organizationSlug: organization.slug,
  });

  if (redirectParams)
    redirect({
      href: `/inventory/receipts?${redirectParams.toString()}`,
      locale,
    });

  const memberRole = await getMemberRole(organization.id);

  const canCreate =
    !organization.closedAt &&
    hasRolePermission(memberRole, {
      inventoryTransaction: ["create"],
    });
  const canUpdateInventory =
    !organization.closedAt &&
    hasRolePermission(memberRole, {
      inventory: ["update"],
    });
  const canViewPurchasing = hasRolePermission(memberRole, {
    purchasing: ["read"],
  });

  if (!hasRolePermission(memberRole, { inventoryTransaction: ["read"] }))
    notFound();

  const receipts = settle(
    getInventoryReceipts(
      organization.slug,
      {
        page,
        pageSize,
        filterField,
        filterOperator,
        filterValue,
        quickFilterValue,
        sortBy,
        sortDirection,
      },
      fetchOptions,
    ),
  );

  return (
    <Suspense fallback={<InventoryReceipts loading />}>
      <InventoryReceiptsContent
        canCreate={canCreate}
        canUpdateInventory={canUpdateInventory}
        canViewPurchasing={canViewPurchasing}
        filterField={filterField}
        filterOperator={filterOperator}
        filterValue={filterValue}
        organization={organization}
        page={page}
        pageSize={pageSize}
        quickFilterValue={quickFilterValue}
        receipts={receipts}
        sortBy={sortBy}
        sortDirection={sortDirection}
      />
    </Suspense>
  );
};

export default InventoryReceiptsPage;
