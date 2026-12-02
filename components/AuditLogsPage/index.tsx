// https://nextjs.org/docs/app/guides/streaming#status-codes

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import AuditLogs from "@/components/AuditLogs";
import ErrorAlert from "@/components/ErrorAlert";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import {
  auditLogFilterFieldValues,
  auditLogSortFieldValues,
  filterOperatorValues,
} from "@/types/api";
import type {
  AuditLogFilterField,
  AuditLogResponse,
  AuditLogSortField,
  AuditResource,
} from "@/types/audit";
import type { FilterOperator, SortDirection } from "@/types/dataGrid";
import type { Ingredient } from "@/types/inventory";
import type { Organization, OrganizationResponse } from "@/types/organizations";

import { getAuditLogs } from "@/utils/audit";
import { getQuickFilterEnums, resolveGridSearchParams } from "@/utils/dataGrid";
import { getAuditLogEnumOptions } from "@/utils/enumOptions";
import { type FetchResult, settle } from "@/utils/fetcher";
import { getOrganizations, hasRolePermission } from "@/utils/organizations";
import {
  getMemberRole,
  getResolvedAdminOrganization,
  getSession,
  listOrganizations,
} from "@/utils/session";

interface AuditLogSearchParams {
  actorId?: string;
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
}

interface AuditLogsPageProps {
  adminScope?: boolean;
  ancestorId?: string;
  href: string;
  ingredient?: Ingredient;
  locale: Locale;
  resource?: AuditResource;
  resourceId?: string;
  searchParams: AuditLogSearchParams;
}

interface AuditLogsContentProps {
  ancestorId?: string;
  auditLogs: Promise<FetchResult<{ logs: AuditLogResponse[]; total: number }>>;
  filterField?: AuditLogFilterField;
  filterOperator?: FilterOperator;
  filterValue?: string;
  ingredient?: Ingredient;
  joinedOrganizations: Promise<FetchResult<Organization[] | undefined>>;
  organization?: Organization;
  organizations: Promise<FetchResult<OrganizationResponse[]>>;
  page: number;
  pageSize: number;
  quickFilterValue?: string;
  resource?: AuditResource;
  resourceId?: string;
  sortBy?: AuditLogSortField;
  sortDirection?: SortDirection;
}

const AuditLogsContent = async ({
  auditLogs: auditLogsResult,
  joinedOrganizations: joinedOrganizationsResult,
  organizations: organizationsResult,
  ...props
}: AuditLogsContentProps) => {
  const { data: organizations, error: organizationsError } =
    await organizationsResult;
  if (organizationsError) return <ErrorAlert />;

  const { data: auditLogs, error } = await auditLogsResult;
  if (error) return <ErrorAlert />;

  const { data: joinedOrganizations, error: joinedOrganizationsError } =
    await joinedOrganizationsResult;
  if (joinedOrganizationsError) return <ErrorAlert />;

  const { logs, total } = auditLogs;

  return (
    <AuditLogs
      {...props}
      key={props.organization?.slug}
      joinedOrganizations={joinedOrganizations?.map(({ id, slug }) => ({
        id,
        slug,
      }))}
      logs={logs}
      organizations={organizations}
      rowCount={total}
    />
  );
};

const AuditLogsPage = async ({
  adminScope = false,
  ancestorId,
  href,
  ingredient,
  locale,
  resource,
  resourceId,
  searchParams,
}: AuditLogsPageProps) => {
  const cookieStore = await cookies();

  const fetchOptions = { headers: { cookie: cookieStore.toString() } };

  const session = adminScope ? await getSession() : undefined;

  const isAdmin = session?.user?.role === "admin";

  const selectedOrganization = isAdmin
    ? undefined
    : await getResolvedAdminOrganization(searchParams.organization);
  if (!isAdmin && !selectedOrganization) notFound();

  const isVisibleField = (field: string) =>
    field !== "resourceId" &&
    (isAdmin || field !== "organizationId") &&
    (!resource || field !== "resource");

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
    searchParams,
    sortFields: auditLogSortFieldValues.filter(isVisibleField),
    filterFields: auditLogFilterFieldValues.filter(isVisibleField),
    filterOperators: filterOperatorValues,
    organizationSlug: selectedOrganization?.slug,
  });

  if (redirectParams)
    redirect({ href: `${href}?${redirectParams.toString()}`, locale });

  if (selectedOrganization) {
    const memberRole = await getMemberRole(selectedOrganization.id);
    if (!hasRolePermission(memberRole, { auditLog: ["read"] })) notFound();
  }

  const organizations = settle(
    isAdmin ? getOrganizations(fetchOptions) : Promise.resolve([]),
  );

  const [tAudit, tCommon] = await Promise.all([
    getTranslations({ locale, namespace: "audit" }),
    getTranslations({ locale, namespace: "common" }),
  ]);

  const fetchAuditLogs = (quickFilterEnums: string[]) =>
    settle(
      getAuditLogs(
        selectedOrganization?.slug,
        resource,
        resourceId,
        ancestorId,
        {
          actorId: searchParams.actorId,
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

  const auditLogs = quickFilterValue
    ? organizations.then(({ data, error }) =>
        error
          ? { error }
          : fetchAuditLogs(
              getQuickFilterEnums(
                quickFilterValue,
                getAuditLogEnumOptions(tAudit, tCommon, !resource, data),
              ),
            ),
      )
    : fetchAuditLogs([]);

  return (
    <Suspense fallback={<AuditLogs loading resource={resource} />}>
      <AuditLogsContent
        ancestorId={ancestorId}
        auditLogs={auditLogs}
        filterField={filterField}
        filterOperator={filterOperator}
        filterValue={filterValue}
        ingredient={ingredient}
        joinedOrganizations={settle(
          isAdmin ? listOrganizations() : Promise.resolve(undefined),
        )}
        organization={selectedOrganization}
        organizations={organizations}
        page={page}
        pageSize={pageSize}
        quickFilterValue={quickFilterValue}
        resource={resource}
        resourceId={resourceId}
        sortBy={sortBy}
        sortDirection={sortDirection}
      />
    </Suspense>
  );
};

type AuditLogsTarget = Pick<
  AuditLogsPageProps,
  "ancestorId" | "href" | "ingredient" | "resourceId"
>;

interface CreateAuditLogsPageOptions<Params> {
  adminScope?: boolean;
  resolveTarget: (
    params: Params,
    searchParams: AuditLogSearchParams,
  ) => AuditLogsTarget | Promise<AuditLogsTarget>;
  resource?: AuditResource;
}

interface AuditLogsRouteProps<Params> {
  params: Promise<Params & { locale: Locale }>;
  searchParams: Promise<AuditLogSearchParams>;
}

export const generateAuditLogsMetadata = async ({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata> => {
  const { locale } = await params;
  const tAudit = await getTranslations({ locale, namespace: "audit" });

  return { title: tAudit("title") };
};

export const createAuditLogsPage = <Params extends object>({
  adminScope,
  resolveTarget,
  resource,
}: CreateAuditLogsPageOptions<Params>) => {
  const AuditLogsRoute = async ({
    params,
    searchParams,
  }: AuditLogsRouteProps<Params>) => {
    const [routeParams, query] = await Promise.all([params, searchParams]);

    const target = await resolveTarget(routeParams, query);

    return (
      <AuditLogsPage
        {...target}
        adminScope={adminScope}
        locale={routeParams.locale}
        resource={resource}
        searchParams={query}
      />
    );
  };

  return AuditLogsRoute;
};
