// https://nextjs.org/docs/app/guides/streaming#status-codes

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import OrderReviews from ".";

import ErrorAlert from "@/components/ErrorAlert";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import {
  filterOperatorValues,
  storeOrderReviewFilterFieldValues,
  storeOrderReviewSortFieldValues,
} from "@/types/api";
import type { FilterOperator, SortDirection } from "@/types/dataGrid";
import type {
  StoreOrderReview,
  StoreOrderReviewFilterField,
  StoreOrderReviewSortField,
} from "@/types/orders";
import type { Organization } from "@/types/organizations";

import { resolveGridSearchParams } from "@/utils/dataGrid";
import { type FetchResult, settle } from "@/utils/fetcher";
import { getStoreOrderReviews } from "@/utils/orders";
import { hasRolePermission } from "@/utils/organizations";
import {
  getMemberRole,
  getResolvedAdminOrganization,
  getSession,
} from "@/utils/session";

interface OrderReviewsPageProps {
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
}: OrderReviewsPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tOrders = await getTranslations({ locale, namespace: "orders" });

  return { title: tOrders("reviews.label") };
};

interface OrderReviewsContentProps {
  canReply: boolean;
  filterField?: StoreOrderReviewFilterField;
  filterOperator?: FilterOperator;
  filterValue?: string;
  organization: Organization;
  page: number;
  pageSize: number;
  quickFilterValue?: string;
  reviews: Promise<FetchResult<{ reviews: StoreOrderReview[]; total: number }>>;
  sortBy?: StoreOrderReviewSortField;
  sortDirection?: SortDirection;
}

const OrderReviewsContent = async ({
  reviews: reviewsResult,
  ...props
}: OrderReviewsContentProps) => {
  const { data: reviews, error } = await reviewsResult;
  if (error) return <ErrorAlert />;

  return (
    <OrderReviews
      {...props}
      key={props.organization.slug}
      rowCount={reviews.total}
      rows={reviews.reviews}
    />
  );
};

const OrderReviewsPage = async ({
  params,
  searchParams,
}: OrderReviewsPageProps) => {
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
    sortFields: storeOrderReviewSortFieldValues,
    filterFields: storeOrderReviewFilterFieldValues,
    filterOperators: filterOperatorValues,
    organizationSlug: selectedOrganization.slug,
  });

  if (redirectParams)
    redirect({ href: `/orders/reviews?${redirectParams.toString()}`, locale });

  const [memberRole, session] = await Promise.all([
    getMemberRole(selectedOrganization.id),
    getSession(),
  ]);
  const canReply =
    session?.user?.role === "admin" ||
    hasRolePermission(memberRole, { review: ["reply"] });

  const reviews = settle(
    getStoreOrderReviews(
      selectedOrganization.slug,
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
      { headers: { cookie: cookieStore.toString() } },
    ),
  );

  return (
    <Suspense fallback={<OrderReviews loading />}>
      <OrderReviewsContent
        canReply={canReply}
        filterField={filterField}
        filterOperator={filterOperator}
        filterValue={filterValue}
        organization={selectedOrganization}
        page={page}
        pageSize={pageSize}
        quickFilterValue={quickFilterValue}
        reviews={reviews}
        sortBy={sortBy}
        sortDirection={sortDirection}
      />
    </Suspense>
  );
};

export default OrderReviewsPage;
