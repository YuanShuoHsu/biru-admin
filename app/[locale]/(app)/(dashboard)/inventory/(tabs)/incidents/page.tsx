// https://nextjs.org/docs/app/guides/streaming#status-codes

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import Incidents from ".";

import ErrorAlert from "@/components/ErrorAlert";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import type { IngredientIncidentListResponse } from "@/types/inventory";

import { resolveGridSearchParams } from "@/utils/dataGrid";
import { type FetchResult, settle } from "@/utils/fetcher";
import { getIngredientIncidents } from "@/utils/inventory";
import { hasRolePermission } from "@/utils/organizations";
import { getMemberRole, getResolvedAdminOrganization } from "@/utils/session";

interface IncidentsPageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{
    organization?: string;
    page?: string;
    pageSize?: string;
  }>;
}

export const generateMetadata = async ({
  params,
}: IncidentsPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tInventory = await getTranslations({ locale, namespace: "inventory" });

  return { title: tInventory("incidents.label") };
};

interface IncidentsContentProps {
  canUpdate: boolean;
  incidents: Promise<FetchResult<IngredientIncidentListResponse>>;
  organizationSlug: string;
  page: number;
  pageSize: number;
}

const IncidentsContent = async ({
  incidents: incidentsResult,
  ...props
}: IncidentsContentProps) => {
  const { data: incidents, error: incidentsError } = await incidentsResult;
  if (incidentsError) return <ErrorAlert />;

  return (
    <Incidents
      {...props}
      key={props.organizationSlug}
      rowCount={incidents.total}
      rows={incidents.data}
    />
  );
};

const IncidentsPage = async ({ params, searchParams }: IncidentsPageProps) => {
  const [cookieStore, { locale }, rawSearchParams] = await Promise.all([
    cookies(),
    params,
    searchParams,
  ]);

  const organization = await getResolvedAdminOrganization(
    rawSearchParams.organization,
  );
  if (!organization) notFound();

  const { page, pageSize, redirectParams } = resolveGridSearchParams({
    searchParams: rawSearchParams,
    sortFields: [],
    filterFields: [],
    filterOperators: [],
    organizationSlug: organization.slug,
  });

  if (redirectParams)
    redirect({
      href: `/inventory/incidents?${redirectParams.toString()}`,
      locale,
    });

  const memberRole = await getMemberRole(organization.id);

  if (!hasRolePermission(memberRole, { inventory: ["read"] })) notFound();

  const incidents = settle(
    getIngredientIncidents(
      organization.slug,
      { page, pageSize },
      { headers: { cookie: cookieStore.toString() } },
    ),
  );

  return (
    <Suspense fallback={<Incidents loading />}>
      <IncidentsContent
        canUpdate={
          !organization.closedAt &&
          hasRolePermission(memberRole, { inventory: ["update"] })
        }
        incidents={incidents}
        organizationSlug={organization.slug}
        page={page}
        pageSize={pageSize}
      />
    </Suspense>
  );
};

export default IncidentsPage;
