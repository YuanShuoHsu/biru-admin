// https://nextjs.org/docs/app/guides/streaming#status-codes

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import TakeawayPackaging from ".";

import ErrorAlert from "@/components/ErrorAlert";

import type { Locale } from "@/i18n/routing";

import type { TakeawayPackaging as TakeawayPackagingRow } from "@/types/inventory";
import type { Organization } from "@/types/organizations";

import { type FetchResult, settle } from "@/utils/fetcher";
import { getTakeawayPackaging } from "@/utils/inventory";
import { hasRolePermission } from "@/utils/organizations";
import { getMemberRole, getResolvedAdminOrganization } from "@/utils/session";

interface TakeawayPackagingPageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ organization?: string }>;
}

export const generateMetadata = async ({
  params,
}: TakeawayPackagingPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tInventory = await getTranslations({ locale, namespace: "inventory" });

  return { title: tInventory("takeawayPackaging.label") };
};

interface TakeawayPackagingContentProps {
  canViewPurchasing: boolean;
  canWrite: boolean;
  organization: Organization;
  packaging: Promise<FetchResult<TakeawayPackagingRow[]>>;
}

const TakeawayPackagingContent = async ({
  packaging,
  ...props
}: TakeawayPackagingContentProps) => {
  const { data: rows, error } = await packaging;
  if (error) return <ErrorAlert />;

  return (
    <TakeawayPackaging {...props} key={props.organization.slug} rows={rows} />
  );
};

const TakeawayPackagingPage = async ({
  searchParams,
}: TakeawayPackagingPageProps) => {
  const [cookieStore, { organization: organizationSlug }] = await Promise.all([
    cookies(),
    searchParams,
  ]);

  const organization = await getResolvedAdminOrganization(organizationSlug);

  if (!organization) notFound();

  const memberRole = await getMemberRole(organization.id);

  if (!hasRolePermission(memberRole, { inventory: ["read"] })) notFound();

  const packaging = settle(
    getTakeawayPackaging(organization.slug, {
      headers: { cookie: cookieStore.toString() },
    }),
  );

  return (
    <Suspense fallback={<TakeawayPackaging loading />}>
      <TakeawayPackagingContent
        canViewPurchasing={hasRolePermission(memberRole, {
          purchasing: ["read"],
        })}
        canWrite={
          !organization.closedAt &&
          hasRolePermission(memberRole, { inventory: ["update"] })
        }
        organization={organization}
        packaging={packaging}
      />
    </Suspense>
  );
};

export default TakeawayPackagingPage;
