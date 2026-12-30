// https://nextjs.org/docs/app/guides/streaming#status-codes

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import Reports from ".";
import {
  getReportUrl,
  getSalesFields,
  getSalesFilterOperators,
  isInvoicePeriodTab,
  isItemGroupBy,
  REPORT_GRID_FIELDS,
  REPORT_TABS,
  type ReportView,
  resolveReportView,
} from "./definitions";

import ErrorAlert from "@/components/ErrorAlert";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import { filterOperatorValues } from "@/types/api";
import type { FilterOperator, SortDirection } from "@/types/dataGrid";
import type { Organization } from "@/types/organizations";
import type {
  BreakEvenReportResponse,
  CustomerReportResponse,
  InputInvoiceReportResponse,
  InventoryReportResponse,
  InvoicePeriodReportResponse,
  MenuEngineeringReportResponse,
  PersonnelCostReportResponse,
  PromotionReportResponse,
  SalesReportResponse,
  StaffMealReportResponse,
  StoreSalesReportResponse,
} from "@/types/reports";

import {
  getGridSearchParams,
  getQuickFilterEnums,
  resolveGridSearchParams,
} from "@/utils/dataGrid";
import {
  getIngredientEnumOptions,
  getMenuEngineeringEnumOptions,
} from "@/utils/enumOptions";
import { type FetchResult, fetcher, settle } from "@/utils/fetcher";
import { getHref } from "@/utils/href";
import { hasRolePermission } from "@/utils/organizations";
import {
  getMemberRole,
  getResolvedAdminOrganization,
  getSession,
  listOrganizations,
} from "@/utils/session";

interface ReportsPageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{
    customerPeriod?: string;
    filterField?: string;
    filterOperator?: string;
    filterValue?: string;
    groupBy?: string;
    metric?: string;
    month?: string;
    organization?: string;
    page?: string;
    pageSize?: string;
    period?: string;
    quickFilterEnums?: string | string[];
    quickFilterValue?: string;
    scope?: string;
    since?: string;
    sortBy?: string;
    sortDirection?: string;
    tab?: string;
    targetProfit?: string;
    until?: string;
  }>;
}

export const generateMetadata = async ({
  params,
}: ReportsPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tReports = await getTranslations({ locale, namespace: "reports" });

  return { title: tReports("label") };
};

interface ReportsContentProps {
  canManageOperatingCosts: boolean;
  canViewBrandCustomers: boolean;
  canViewBreakEven: boolean;
  canViewCustomers: boolean;
  canViewInventory: boolean;
  canViewPersonnel: boolean;
  canViewSales: boolean;
  canViewStoreSales: boolean;
  canViewWastedCost: boolean;
  filterField?: string;
  filterOperator?: FilterOperator;
  filterValue?: string;
  organization: Organization;
  page: number;
  pageSize: number;
  quickFilterValue?: string;
  reports: Promise<
    [
      FetchResult<SalesReportResponse | undefined>,
      FetchResult<InventoryReportResponse | undefined>,
      FetchResult<PersonnelCostReportResponse | undefined>,
      FetchResult<BreakEvenReportResponse | undefined>,
      FetchResult<InvoicePeriodReportResponse | undefined>,
      FetchResult<MenuEngineeringReportResponse | undefined>,
      FetchResult<CustomerReportResponse | undefined>,
      FetchResult<StaffMealReportResponse | undefined>,
      FetchResult<InputInvoiceReportResponse | undefined>,
      FetchResult<PromotionReportResponse | undefined>,
      FetchResult<StoreSalesReportResponse | undefined>,
    ]
  >;
  sortBy?: string;
  sortDirection?: SortDirection;
  view: ReportView;
}

const ReportsContent = async ({ reports, ...props }: ReportsContentProps) => {
  const [
    salesResult,
    inventoryResult,
    personnelResult,
    breakEvenResult,
    invoicesResult,
    menuEngineeringResult,
    customersResult,
    staffMealsResult,
    inputInvoicesResult,
    promotionsResult,
    storeSalesResult,
  ] = await reports;

  if (
    salesResult.error ||
    inventoryResult.error ||
    personnelResult.error ||
    breakEvenResult.error ||
    invoicesResult.error ||
    menuEngineeringResult.error ||
    customersResult.error ||
    staffMealsResult.error ||
    inputInvoicesResult.error ||
    promotionsResult.error ||
    storeSalesResult.error
  )
    return <ErrorAlert />;

  return (
    <Reports
      {...props}
      breakEven={breakEvenResult.data}
      customers={customersResult.data}
      inputInvoices={inputInvoicesResult.data}
      inventory={inventoryResult.data}
      invoices={invoicesResult.data}
      key={props.organization.slug}
      menuEngineering={menuEngineeringResult.data}
      personnel={personnelResult.data}
      promotions={promotionsResult.data}
      sales={salesResult.data}
      staffMeals={staffMealsResult.data}
      storeSales={storeSalesResult.data}
    />
  );
};

const ReportsPage = async ({ params, searchParams }: ReportsPageProps) => {
  const [cookieStore, { locale }, rawSearchParams] = await Promise.all([
    cookies(),
    params,
    searchParams,
  ]);

  const [organization, organizations, session] = await Promise.all([
    getResolvedAdminOrganization(rawSearchParams.organization),
    listOrganizations(),
    getSession(),
  ]);

  if (!organization) notFound();

  const isAdmin = session?.user?.role === "admin";
  const memberRole = await getMemberRole(organization.id);

  const canViewSales =
    isAdmin || hasRolePermission(memberRole, { revenue: ["read"] });
  const canViewStoreSales =
    canViewSales && (isAdmin || organizations.length > 1);

  const canViewInventory =
    isAdmin ||
    hasRolePermission(memberRole, { inventoryTransaction: ["read"] });

  const canViewPersonnel =
    isAdmin || hasRolePermission(memberRole, { payslip: ["read"] });

  const canViewWastedCost =
    isAdmin || hasRolePermission(memberRole, { purchasing: ["read"] });

  const canViewBreakEven =
    isAdmin || hasRolePermission(memberRole, { operatingCost: ["read"] });

  const canManageOperatingCosts =
    isAdmin || hasRolePermission(memberRole, { operatingCost: ["update"] });

  const canViewCustomers =
    isAdmin || hasRolePermission(memberRole, { customerReport: ["read"] });

  const tabPermissions = {
    breakEven: canViewBreakEven,
    customers: canViewCustomers,
    inputInvoices: canViewWastedCost,
    inventory: canViewInventory,
    invoices: canViewBreakEven,
    menuEngineering: canViewBreakEven,
    personnel: canViewPersonnel,
    promotions: canViewSales,
    sales: canViewSales,
    staffMeals: canViewPersonnel,
    storeSales: canViewStoreSales,
  };

  const tabs = REPORT_TABS.filter((tab) => tabPermissions[tab]);

  if (!tabs.length) notFound();

  const view = resolveReportView(
    { ...rawSearchParams, scope: isAdmin ? rawSearchParams.scope : undefined },
    tabs,
  );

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
    ...REPORT_GRID_FIELDS[view.tab],
    ...(view.tab === "sales" && { sortFields: getSalesFields(view.groupBy) }),
    filterOperators:
      view.tab === "sales"
        ? getSalesFilterOperators(view.groupBy, rawSearchParams.filterField)
        : filterOperatorValues,
    organizationSlug: organization.slug,
  });

  const canonicalParams = new URLSearchParams({
    organization: organization.slug,
    tab: view.tab,
    since: view.since,
    until: view.until,
    groupBy: view.groupBy,
    month: view.month,
    ...(view.tab === "storeSales" && { metric: view.metric }),
    ...(isInvoicePeriodTab(view.tab) && { period: view.period }),
    ...(view.tab === "customers" && {
      customerPeriod: view.customerPeriod,
      ...(isAdmin && { scope: view.scope }),
    }),
    ...(view.targetProfit && { targetProfit: view.targetProfit }),
  });

  if (
    [...canonicalParams].some(
      ([key, value]) =>
        rawSearchParams[key as keyof typeof rawSearchParams] !== value,
    )
  ) {
    canonicalParams.set("page", "1");
    canonicalParams.set("pageSize", String(pageSize));
    redirect({ href: `/reports?${canonicalParams.toString()}`, locale });
  }

  if (redirectParams)
    redirect({ href: `/reports?${redirectParams.toString()}`, locale });

  if (view.tab === "sales" && !isItemGroupBy(view.groupBy) && quickFilterValue)
    redirect({
      href: getHref("/reports", {
        ...rawSearchParams,
        quickFilterEnums: undefined,
        quickFilterValue: undefined,
      }),
      locale,
    });

  const quickFilterEnums = !quickFilterValue
    ? []
    : view.tab === "inventory"
      ? getQuickFilterEnums(
          quickFilterValue,
          getIngredientEnumOptions(
            await getTranslations({ locale, namespace: "inventory" }),
          ),
        )
      : view.tab === "menuEngineering"
        ? getQuickFilterEnums(
            quickFilterValue,
            getMenuEngineeringEnumOptions(
              await getTranslations({ locale, namespace: "reports" }),
            ),
          )
        : [];

  const fetchOptions = {
    headers: { "Accept-Language": locale, cookie: cookieStore.toString() },
  };
  const reportUrl = getReportUrl(
    organization.slug,
    view,
    getGridSearchParams({
      filterField,
      filterOperator,
      filterValue,
      page,
      pageSize,
      quickFilterEnums,
      quickFilterValue,
      sortBy,
      sortDirection,
    }),
  );

  const reports = Promise.all([
    settle(
      view.tab === "sales"
        ? fetcher<SalesReportResponse>(reportUrl, fetchOptions)
        : Promise.resolve(undefined),
    ),
    settle(
      view.tab === "inventory"
        ? fetcher<InventoryReportResponse>(reportUrl, fetchOptions)
        : Promise.resolve(undefined),
    ),
    settle(
      view.tab === "personnel"
        ? fetcher<PersonnelCostReportResponse>(reportUrl, fetchOptions)
        : Promise.resolve(undefined),
    ),
    settle(
      view.tab === "breakEven"
        ? fetcher<BreakEvenReportResponse>(reportUrl, fetchOptions)
        : Promise.resolve(undefined),
    ),
    settle(
      view.tab === "invoices"
        ? fetcher<InvoicePeriodReportResponse>(reportUrl, fetchOptions)
        : Promise.resolve(undefined),
    ),
    settle(
      view.tab === "menuEngineering"
        ? fetcher<MenuEngineeringReportResponse>(reportUrl, fetchOptions)
        : Promise.resolve(undefined),
    ),
    settle(
      view.tab === "customers"
        ? fetcher<CustomerReportResponse>(reportUrl, fetchOptions)
        : Promise.resolve(undefined),
    ),
    settle(
      view.tab === "staffMeals"
        ? fetcher<StaffMealReportResponse>(reportUrl, fetchOptions)
        : Promise.resolve(undefined),
    ),
    settle(
      view.tab === "inputInvoices"
        ? fetcher<InputInvoiceReportResponse>(reportUrl, fetchOptions)
        : Promise.resolve(undefined),
    ),
    settle(
      view.tab === "promotions"
        ? fetcher<PromotionReportResponse>(reportUrl, fetchOptions)
        : Promise.resolve(undefined),
    ),
    settle(
      view.tab === "storeSales"
        ? fetcher<StoreSalesReportResponse>(reportUrl, fetchOptions)
        : Promise.resolve(undefined),
    ),
  ]);

  const reportsProps = {
    canManageOperatingCosts,
    canViewBrandCustomers: isAdmin,
    canViewBreakEven,
    canViewCustomers,
    canViewInventory,
    canViewPersonnel,
    canViewSales,
    canViewStoreSales,
    canViewWastedCost,
    filterField,
    filterOperator,
    filterValue,
    organization,
    page,
    pageSize,
    quickFilterValue,
    sortBy,
    sortDirection,
    view,
  };

  return (
    <Suspense fallback={<Reports {...reportsProps} loading />}>
      <ReportsContent {...reportsProps} reports={reports} />
    </Suspense>
  );
};

export default ReportsPage;
