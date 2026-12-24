// https://nextjs.org/docs/app/guides/streaming#status-codes

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import EquipmentList from ".";

import ErrorAlert from "@/components/ErrorAlert";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import type { Equipment } from "@/types/equipment";
import type { Organization } from "@/types/organizations";

import { resolveGridSearchParams } from "@/utils/dataGrid";
import { getEquipment } from "@/utils/equipment";
import { type FetchResult, settle } from "@/utils/fetcher";
import { hasRolePermission } from "@/utils/organizations";
import { getMemberRole, getResolvedAdminOrganization } from "@/utils/session";

interface EquipmentPageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{
    organization?: string;
    page?: string;
    pageSize?: string;
    quickFilterValue?: string;
  }>;
}

export const generateMetadata = async ({
  params,
}: EquipmentPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tEquipment = await getTranslations({
    locale,
    namespace: "equipment",
  });

  return { title: tEquipment("label") };
};

interface EquipmentContentProps {
  canCreate: boolean;
  canDelete: boolean;
  canMaintain: boolean;
  canUpdate: boolean;
  equipment: Promise<FetchResult<{ equipment: Equipment[]; total: number }>>;
  organization: Organization;
  page: number;
  pageSize: number;
  quickFilterValue?: string;
}

const EquipmentContent = async ({
  equipment: equipmentResult,
  ...props
}: EquipmentContentProps) => {
  const { data: equipment, error: equipmentError } = await equipmentResult;
  if (equipmentError) return <ErrorAlert />;

  const { equipment: rows, total: rowCount } = equipment;

  return (
    <EquipmentList
      {...props}
      key={props.organization.slug}
      rowCount={rowCount}
      rows={rows}
    />
  );
};

const EquipmentPage = async ({ params, searchParams }: EquipmentPageProps) => {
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
      href: `/equipment?${redirectParams.toString()}`,
      locale,
    });

  const memberRole = await getMemberRole(organization.id);

  if (!hasRolePermission(memberRole, { equipment: ["read"] })) notFound();

  const equipment = settle(
    getEquipment(
      organization.slug,
      { page, pageSize, quickFilterValue },
      fetchOptions,
    ),
  );

  return (
    <Suspense fallback={<EquipmentList loading />}>
      <EquipmentContent
        canCreate={hasRolePermission(memberRole, { equipment: ["create"] })}
        canDelete={hasRolePermission(memberRole, { equipment: ["delete"] })}
        canMaintain={hasRolePermission(memberRole, {
          equipment: ["maintain"],
        })}
        canUpdate={hasRolePermission(memberRole, { equipment: ["update"] })}
        equipment={equipment}
        organization={organization}
        page={page}
        pageSize={pageSize}
        quickFilterValue={quickFilterValue}
      />
    </Suspense>
  );
};

export default EquipmentPage;
