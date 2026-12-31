// https://nextjs.org/docs/app/guides/streaming#status-codes

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import ErrorAlert from "@/components/ErrorAlert";
import PrepaidPurchases from "@/components/PrepaidPurchases";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import {
  filterOperatorValues,
  prepaidPurchaseFilterFieldValues,
  prepaidPurchaseSortFieldValues,
} from "@/types/api";
import type { FilterOperator, SortDirection } from "@/types/dataGrid";
import type {
  PrepaidPurchaseFilterField,
  PrepaidPurchaseListResponse,
  PrepaidPurchaseSortField,
} from "@/types/prepaid";

import { getQuickFilterEnums, resolveGridSearchParams } from "@/utils/dataGrid";
import { getPrepaidPurchaseEnumOptions } from "@/utils/enumOptions";
import { type FetchResult, settle } from "@/utils/fetcher";
import { getPrepaidPurchases } from "@/utils/prepaid";
import { getSession } from "@/utils/session";

interface AdminPrepaidPurchasesPageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{
    filterField?: string;
    filterOperator?: string;
    filterValue?: string;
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
}: AdminPrepaidPurchasesPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tPrepaid = await getTranslations({ locale, namespace: "prepaid" });

  return { title: tPrepaid("purchases.label") };
};

interface AdminPrepaidPurchasesContentProps {
  filterField?: PrepaidPurchaseFilterField;
  filterOperator?: FilterOperator;
  filterValue?: string;
  page: number;
  pageSize: number;
  quickFilterValue?: string;
  purchases: Promise<FetchResult<PrepaidPurchaseListResponse>>;
  sortBy?: PrepaidPurchaseSortField;
  sortDirection?: SortDirection;
}

const AdminPrepaidPurchasesContent = async ({
  purchases: purchasesResult,
  ...props
}: AdminPrepaidPurchasesContentProps) => {
  const { data, error } = await purchasesResult;
  if (error) return <ErrorAlert />;

  return <PrepaidPurchases {...props} rowCount={data.total} rows={data.data} />;
};

const AdminPrepaidPurchasesPage = async ({
  params,
  searchParams,
}: AdminPrepaidPurchasesPageProps) => {
  const [session, cookieStore, { locale }, rawSearchParams] = await Promise.all(
    [getSession(), cookies(), params, searchParams],
  );

  if (session?.user?.role !== "admin") notFound();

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
  });

  if (redirectParams)
    redirect({
      href: `/prepaid/purchases?${redirectParams.toString()}`,
      locale,
    });

  const tPrepaid = await getTranslations({ locale, namespace: "prepaid" });

  const quickFilterEnums = quickFilterValue
    ? getQuickFilterEnums(
        quickFilterValue,
        getPrepaidPurchaseEnumOptions(tPrepaid),
      )
    : [];

  const purchases = settle(
    getPrepaidPurchases(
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
      <AdminPrepaidPurchasesContent
        filterField={filterField}
        filterOperator={filterOperator}
        filterValue={filterValue}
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

export default AdminPrepaidPurchasesPage;
