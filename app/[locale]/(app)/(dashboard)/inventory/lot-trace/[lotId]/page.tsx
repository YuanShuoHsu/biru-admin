// https://nextjs.org/docs/app/guides/streaming#status-codes

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import LotTrace from ".";

import ErrorAlert from "@/components/ErrorAlert";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import { lotTraceScopeValues } from "@/types/api";

import { resolveGridSearchParams } from "@/utils/dataGrid";
import { isMissingResource, settle } from "@/utils/fetcher";
import { getLotTrace } from "@/utils/inventory";
import { hasRolePermission } from "@/utils/organizations";
import { getMemberRole, getResolvedAdminOrganization } from "@/utils/session";

interface LotTracePageProps {
  params: Promise<{ locale: Locale; lotId: string }>;
  searchParams: Promise<{
    organization?: string;
    page?: string;
    pageSize?: string;
    scope?: string;
  }>;
}

export const generateMetadata = async ({
  params,
}: LotTracePageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tInventory = await getTranslations({ locale, namespace: "inventory" });

  return { title: tInventory("lotTrace.orders.label") };
};

const LotTracePage = async ({ params, searchParams }: LotTracePageProps) => {
  const [cookieStore, { locale, lotId }, rawSearchParams] = await Promise.all([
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
      href: `/inventory/lot-trace/${lotId}?${redirectParams.toString()}`,
      locale,
    });

  const memberRole = await getMemberRole(organization.id);

  if (!hasRolePermission(memberRole, { inventory: ["read"], order: ["read"] }))
    notFound();

  const scope =
    lotTraceScopeValues.find((value) => value === rawSearchParams.scope) ??
    "allocated";

  const { data: trace, error: traceError } = await settle(
    getLotTrace(
      organization.slug,
      lotId,
      scope,
      { page, pageSize },
      {
        headers: { "Accept-Language": locale, cookie: cookieStore.toString() },
      },
    ),
  );
  if (isMissingResource(traceError)) notFound();
  if (traceError) return <ErrorAlert />;

  return (
    <LotTrace
      canCreateIncident={
        !organization.closedAt &&
        hasRolePermission(memberRole, { inventoryTransaction: ["create"] })
      }
      canExport={hasRolePermission(memberRole, { order: ["export"] })}
      canViewPurchasing={hasRolePermission(memberRole, {
        purchasing: ["read"],
      })}
      initialTrace={trace}
      key={`${organization.slug}-${lotId}`}
      lotId={lotId}
      organizationSlug={organization.slug}
      page={page}
      pageSize={pageSize}
      scope={scope}
    />
  );
};

export default LotTracePage;
