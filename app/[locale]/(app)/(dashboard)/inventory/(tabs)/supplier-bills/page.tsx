// https://nextjs.org/docs/app/guides/streaming#status-codes

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import SupplierBills from ".";

import ErrorAlert from "@/components/ErrorAlert";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import {
  filterOperatorValues,
  supplierBillFilterFieldValues,
  supplierBillSortFieldValues,
} from "@/types/api";
import type { FilterOperator, SortDirection } from "@/types/dataGrid";
import type {
  SupplierBillFilterField,
  SupplierBillSortField,
  SupplierBillSummary,
  SupplierPayablesResponse,
} from "@/types/inventory";
import type { Organization } from "@/types/organizations";

import { getQuickFilterEnums, resolveGridSearchParams } from "@/utils/dataGrid";
import { getSupplierBillEnumOptions } from "@/utils/enumOptions";
import { type FetchResult, settle } from "@/utils/fetcher";
import { getSupplierBills, getSupplierPayables } from "@/utils/inventory";
import { hasRolePermission } from "@/utils/organizations";
import { getMemberRole, getResolvedAdminOrganization } from "@/utils/session";

interface SupplierBillsPageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{
    filterField?: string;
    filterOperator?: string;
    filterValue?: string;
    organization?: string;
    page?: string;
    pageSize?: string;
    quickFilterEnums?: string | string[];
    quickFilterValue?: string;
    sortBy?: string;
    sortDirection?: string;
  }>;
}

export const generateMetadata = async ({
  params,
}: SupplierBillsPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tInventory = await getTranslations({ locale, namespace: "inventory" });

  return { title: tInventory("supplierBills.label") };
};

interface SupplierBillsContentProps {
  canSettle: boolean;
  filterField?: SupplierBillFilterField;
  filterOperator?: FilterOperator;
  filterValue?: string;
  organization: Organization;
  page: number;
  pageSize: number;
  payables: Promise<FetchResult<SupplierPayablesResponse>>;
  quickFilterValue?: string;
  sortBy?: SupplierBillSortField;
  sortDirection?: SortDirection;
  supplierBills: Promise<
    FetchResult<{ supplierBills: SupplierBillSummary[]; total: number }>
  >;
}

const SupplierBillsContent = async ({
  payables: payablesResult,
  supplierBills: supplierBillsResult,
  ...props
}: SupplierBillsContentProps) => {
  const [
    { data: payables, error: payablesError },
    { data: supplierBills, error: supplierBillsError },
  ] = await Promise.all([payablesResult, supplierBillsResult]);
  if (payablesError || supplierBillsError) return <ErrorAlert />;

  const { supplierBills: rows, total: rowCount } = supplierBills;

  return (
    <SupplierBills
      {...props}
      key={props.organization.slug}
      payables={payables}
      rowCount={rowCount}
      rows={rows}
    />
  );
};

const SupplierBillsPage = async ({
  params,
  searchParams,
}: SupplierBillsPageProps) => {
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
    sortFields: supplierBillSortFieldValues,
    filterFields: supplierBillFilterFieldValues,
    filterOperators: filterOperatorValues,
    organizationSlug: organization.slug,
  });

  if (redirectParams)
    redirect({
      href: `/inventory/supplier-bills?${redirectParams.toString()}`,
      locale,
    });

  const memberRole = await getMemberRole(organization.id);

  if (!hasRolePermission(memberRole, { purchasing: ["read"] })) notFound();

  const quickFilterEnums = quickFilterValue
    ? getQuickFilterEnums(
        quickFilterValue,
        getSupplierBillEnumOptions(
          await getTranslations({ locale, namespace: "inventory" }),
        ),
      )
    : [];

  const supplierBills = settle(
    getSupplierBills(
      organization.slug,
      {
        page,
        pageSize,
        filterField,
        filterOperator,
        filterValue,
        quickFilterEnums,
        quickFilterValue,
        sortBy,
        sortDirection,
      },
      fetchOptions,
    ),
  );

  const payables = settle(getSupplierPayables(organization.slug, fetchOptions));

  return (
    <Suspense fallback={<SupplierBills loading />}>
      <SupplierBillsContent
        canSettle={hasRolePermission(memberRole, { purchasing: ["settle"] })}
        filterField={filterField}
        filterOperator={filterOperator}
        filterValue={filterValue}
        organization={organization}
        page={page}
        pageSize={pageSize}
        payables={payables}
        quickFilterValue={quickFilterValue}
        sortBy={sortBy}
        sortDirection={sortDirection}
        supplierBills={supplierBills}
      />
    </Suspense>
  );
};

export default SupplierBillsPage;
