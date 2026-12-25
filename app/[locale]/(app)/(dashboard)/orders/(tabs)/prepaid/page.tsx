// https://nextjs.org/docs/app/guides/streaming#status-codes

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import PrepaidPurchases from ".";

import ErrorAlert from "@/components/ErrorAlert";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import {
  filterOperatorValues,
  prepaidPurchaseFilterFieldValues,
  prepaidPurchaseSortFieldValues,
} from "@/types/api";
import type { FilterOperator, SortDirection } from "@/types/dataGrid";
import type { Organization } from "@/types/organizations";
import type {
  PrepaidPurchaseFilterField,
  PrepaidPurchaseListResponse,
  PrepaidPurchaseSortField,
} from "@/types/prepaid";

import { getQuickFilterEnums, resolveGridSearchParams } from "@/utils/dataGrid";
import { getPrepaidPurchaseEnumOptions } from "@/utils/enumOptions";
import { type FetchResult, settle } from "@/utils/fetcher";
import { hasRolePermission } from "@/utils/organizations";
import { getPrepaidPurchases } from "@/utils/prepaid";
import {
  getMemberRole,
  getResolvedAdminOrganization,
  getSession,
} from "@/utils/session";

interface PrepaidPurchasesPageProps {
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
}: PrepaidPurchasesPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tPrepaid = await getTranslations({ locale, namespace: "prepaid" });

  return { title: tPrepaid("purchases.label") };
};

interface PrepaidPurchasesContentProps {
  canRefund: boolean;
  filterField?: PrepaidPurchaseFilterField;
  filterOperator?: FilterOperator;
  filterValue?: string;
  organization: Organization;
  page: number;
  pageSize: number;
  quickFilterValue?: string;
  purchases: Promise<FetchResult<PrepaidPurchaseListResponse>>;
  sortBy?: PrepaidPurchaseSortField;
  sortDirection?: SortDirection;
}

const PrepaidPurchasesContent = async ({
  purchases: purchasesResult,
  ...props
}: PrepaidPurchasesContentProps) => {
  const { data, error } = await purchasesResult;
  if (error) return <ErrorAlert />;

  return (
    <PrepaidPurchases
      {...props}
      key={props.organization.slug}
      rowCount={data.total}
      rows={data.data}
    />
  );
};

const PrepaidPurchasesPage = async ({
  params,
  searchParams,
}: PrepaidPurchasesPageProps) => {
  const [cookieStore, { locale }, rawSearchParams] = await Promise.all([
    cookies(),
    params,
    searchParams,
  ]);

  const selectedOrganization = await getResolvedAdminOrganization(
    rawSearchParams.organization,
  );
  if (!selectedOrganization) notFound();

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
    sortFields: prepaidPurchaseSortFieldValues,
    filterFields: prepaidPurchaseFilterFieldValues,
    filterOperators: filterOperatorValues,
    organizationSlug: selectedOrganization.slug,
  });

  if (redirectParams)
    redirect({ href: `/orders/prepaid?${redirectParams.toString()}`, locale });

  const tPrepaid = await getTranslations({ locale, namespace: "prepaid" });

  const quickFilterEnums = quickFilterValue
    ? getQuickFilterEnums(
        quickFilterValue,
        getPrepaidPurchaseEnumOptions(tPrepaid),
      )
    : [];

  const [memberRole, session] = await Promise.all([
    getMemberRole(selectedOrganization.id),
    getSession(),
  ]);
  const canRefund =
    session?.user?.role === "admin" ||
    hasRolePermission(memberRole, { refund: ["create"] });

  const purchases = settle(
    getPrepaidPurchases(
      selectedOrganization.slug,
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
      {
        headers: { "Accept-Language": locale, cookie: cookieStore.toString() },
      },
    ),
  );

  return (
    <Suspense fallback={<PrepaidPurchases loading />}>
      <PrepaidPurchasesContent
        canRefund={canRefund}
        filterField={filterField}
        filterOperator={filterOperator}
        filterValue={filterValue}
        organization={selectedOrganization}
        page={page}
        pageSize={pageSize}
        quickFilterValue={quickFilterValue}
        purchases={purchases}
        sortBy={sortBy}
        sortDirection={sortDirection}
      />
    </Suspense>
  );
};

export default PrepaidPurchasesPage;
