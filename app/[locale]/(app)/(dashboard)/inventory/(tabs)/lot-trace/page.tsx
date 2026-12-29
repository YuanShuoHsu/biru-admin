// https://nextjs.org/docs/app/guides/streaming#status-codes

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import LotEntries from ".";

import ErrorAlert from "@/components/ErrorAlert";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import type { IngredientLotEntryListResponse } from "@/types/inventory";

import { resolveGridSearchParams } from "@/utils/dataGrid";
import { type FetchResult, settle } from "@/utils/fetcher";
import { getIngredientLotEntries } from "@/utils/inventory";
import { hasRolePermission } from "@/utils/organizations";
import {
  getMemberRole,
  getResolvedAdminOrganization,
  getSession,
} from "@/utils/session";

interface LotEntriesPageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{
    allStores?: string;
    organization?: string;
    page?: string;
    pageSize?: string;
    quickFilterValue?: string;
  }>;
}

export const generateMetadata = async ({
  params,
}: LotEntriesPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tInventory = await getTranslations({ locale, namespace: "inventory" });

  return { title: tInventory("lotTrace.label") };
};

interface LotEntriesContentProps {
  allStores: boolean;
  canViewAllStores: boolean;
  canViewPurchasing: boolean;
  entries: Promise<FetchResult<IngredientLotEntryListResponse>>;
  organizationSlug: string;
  page: number;
  pageSize: number;
  quickFilterValue?: string;
}

const LotEntriesContent = async ({
  entries: entriesResult,
  ...props
}: LotEntriesContentProps) => {
  const { data: entries, error: entriesError } = await entriesResult;
  if (entriesError) return <ErrorAlert />;

  return (
    <LotEntries
      {...props}
      key={props.organizationSlug}
      rowCount={entries.total}
      rows={entries.data}
    />
  );
};

const LotEntriesPage = async ({
  params,
  searchParams,
}: LotEntriesPageProps) => {
  const [cookieStore, { locale }, rawSearchParams, session] = await Promise.all(
    [cookies(), params, searchParams, getSession()],
  );

  const organization = await getResolvedAdminOrganization(
    rawSearchParams.organization,
  );
  if (!organization) notFound();

  const { page, pageSize, quickFilterValue, redirectParams } =
    resolveGridSearchParams({
      searchParams: rawSearchParams,
      sortFields: [],
      filterFields: [],
      filterOperators: [],
      organizationSlug: organization.slug,
    });

  if (redirectParams)
    redirect({
      href: `/inventory/lot-trace?${redirectParams.toString()}`,
      locale,
    });

  const memberRole = await getMemberRole(organization.id);

  if (!hasRolePermission(memberRole, { inventory: ["read"] })) notFound();

  const canViewAllStores = session?.user?.role === "admin";
  const allStores = canViewAllStores && rawSearchParams.allStores === "true";

  const entries = settle(
    getIngredientLotEntries(
      organization.slug,
      allStores,
      { page, pageSize, quickFilterValue },
      {
        headers: { "Accept-Language": locale, cookie: cookieStore.toString() },
      },
    ),
  );

  return (
    <Suspense fallback={<LotEntries loading />}>
      <LotEntriesContent
        allStores={allStores}
        canViewAllStores={canViewAllStores}
        canViewPurchasing={hasRolePermission(memberRole, {
          purchasing: ["read"],
        })}
        entries={entries}
        organizationSlug={organization.slug}
        page={page}
        pageSize={pageSize}
        quickFilterValue={quickFilterValue}
      />
    </Suspense>
  );
};

export default LotEntriesPage;
