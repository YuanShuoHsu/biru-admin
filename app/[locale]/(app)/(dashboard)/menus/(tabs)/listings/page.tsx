// https://nextjs.org/docs/app/guides/streaming#status-codes

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import MenusListings from ".";

import ErrorAlert from "@/components/ErrorAlert";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import {
  filterOperatorValues,
  storeCatalogItemFilterFieldValues,
  storeCatalogItemSortFieldValues,
} from "@/types/api";
import type {
  StoreCatalogItem,
  StoreCatalogItemFilterField,
  StoreCatalogItemSortField,
} from "@/types/catalog";
import type { FilterOperator, SortDirection } from "@/types/dataGrid";
import type { PrepTimeResponse } from "@/types/orders";
import type { Organization } from "@/types/organizations";

import { getQuickFilterEnums, resolveGridSearchParams } from "@/utils/dataGrid";
import { getMenuEnumOptions } from "@/utils/enumOptions";
import { type FetchResult, settle } from "@/utils/fetcher";
import { getAdminStoreCatalogItems } from "@/utils/menus";
import { getAdminPrepTimes } from "@/utils/orders";
import { getOrganization, hasRolePermission } from "@/utils/organizations";
import {
  getMemberRole,
  getResolvedAdminOrganization,
  getSession,
} from "@/utils/session";

const LISTINGS_PAGE_SIZE = 50;

interface MenusListingsPageProps {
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
}: MenusListingsPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tMenus = await getTranslations({ locale, namespace: "menus" });

  return { title: tMenus("listings.label") };
};

interface MenusListingsContentProps {
  canCreate: boolean;
  canEditPrice: boolean;
  canUpdateAvailability: boolean;
  canViewAuditLog: boolean;
  canViewRecipe: boolean;
  canWrite: boolean;
  driveThruEnabled: boolean;
  filterField?: StoreCatalogItemFilterField;
  filterOperator?: FilterOperator;
  filterValue?: string;
  items: Promise<FetchResult<{ items: StoreCatalogItem[]; total: number }>>;
  organization: Organization;
  page: number;
  pageSize: number;
  prepTimes: Promise<PrepTimeResponse[] | undefined>;
  quickFilterValue?: string;
  sortBy?: StoreCatalogItemSortField;
  sortDirection?: SortDirection;
}

const MenusListingsContent = async ({
  items: itemsResult,
  prepTimes: prepTimesResult,
  ...props
}: MenusListingsContentProps) => {
  const { data: items, error: itemsError } = await itemsResult;
  if (itemsError) return <ErrorAlert />;

  const { items: rows, total: rowCount } = items;

  const prepTimes = await prepTimesResult;

  return (
    <MenusListings
      {...props}
      key={props.organization.slug}
      prepTimes={prepTimes}
      rowCount={rowCount}
      rows={rows}
    />
  );
};

const MenusListingsPage = async ({
  params,
  searchParams,
}: MenusListingsPageProps) => {
  const [cookieStore, { locale }, rawSearchParams] = await Promise.all([
    cookies(),
    params,
    searchParams,
  ]);

  const fetchOptions = {
    headers: { "Accept-Language": locale, cookie: cookieStore.toString() },
  };

  const { data: organization, error: organizationError } = await settle(
    getResolvedAdminOrganization(rawSearchParams.organization),
  );
  if (organizationError) return <ErrorAlert />;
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
    sortFields: storeCatalogItemSortFieldValues,
    filterFields: storeCatalogItemFilterFieldValues,
    filterOperators: filterOperatorValues,
    organizationSlug: organization.slug,
    defaultPageSize: LISTINGS_PAGE_SIZE,
  });

  if (redirectParams)
    redirect({ href: `/menus/listings?${redirectParams.toString()}`, locale });

  const [tCatalog, tMenus, tOrder] = await Promise.all([
    getTranslations({ locale, namespace: "catalog" }),
    getTranslations({ locale, namespace: "menus" }),
    getTranslations({ locale, namespace: "order" }),
  ]);

  const quickFilterEnums = quickFilterValue
    ? getQuickFilterEnums(
        quickFilterValue,
        getMenuEnumOptions(tCatalog, tMenus, tOrder),
      )
    : [];

  const items = settle(
    getAdminStoreCatalogItems(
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

  const [role, session, { data: organizationDetail }] = await Promise.all([
    getMemberRole(organization.id),
    getSession(),
    settle(getOrganization(organization.slug)),
  ]);

  const canCreate =
    !organization.closedAt && hasRolePermission(role, { menu: ["create"] });
  const canWrite =
    !organization.closedAt && hasRolePermission(role, { menu: ["update"] });
  const canUpdateAvailability =
    !organization.closedAt &&
    hasRolePermission(role, {
      itemAvailability: ["update"],
    });
  const canViewAuditLog = hasRolePermission(role, { auditLog: ["read"] });
  const canViewRecipe = hasRolePermission(role, { inventory: ["read"] });
  const canReadOrders = hasRolePermission(role, { order: ["read"] });
  // 門市沒開自訂售價時後端拒絕改價（403 priceSetByBrand），平台管理員除外
  const canEditPrice =
    canWrite &&
    (session?.user?.role === "admin" ||
      !!organizationDetail?.allowLocalPricing);
  const prepTimes = items.then(({ error }) =>
    !error && canReadOrders
      ? getAdminPrepTimes(organization.slug, fetchOptions)
      : undefined,
  );

  return (
    <Suspense fallback={<MenusListings loading />}>
      <MenusListingsContent
        canCreate={canCreate}
        canEditPrice={canEditPrice}
        canUpdateAvailability={canUpdateAvailability}
        canViewAuditLog={canViewAuditLog}
        canViewRecipe={canViewRecipe}
        canWrite={canWrite}
        driveThruEnabled={organizationDetail?.driveThruEnabled ?? true}
        filterField={filterField}
        filterOperator={filterOperator}
        filterValue={filterValue}
        items={items}
        organization={organization}
        page={page}
        pageSize={pageSize}
        prepTimes={prepTimes}
        quickFilterValue={quickFilterValue}
        sortBy={sortBy}
        sortDirection={sortDirection}
      />
    </Suspense>
  );
};

export default MenusListingsPage;
