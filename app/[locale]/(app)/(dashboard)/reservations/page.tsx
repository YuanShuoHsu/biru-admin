import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import Reservations from ".";

import ErrorAlert from "@/components/ErrorAlert";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import type { AdminReservationsResponse } from "@/types/reservations";

import { fetcher, settle } from "@/utils/fetcher";
import { hasRolePermission } from "@/utils/organizations";
import { getReservationsUrl } from "@/utils/reservations";
import { getMemberRole, getResolvedAdminOrganization } from "@/utils/session";

interface ReservationsPageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ date?: string; organization?: string }>;
}

export const generateMetadata = async ({
  params,
}: ReservationsPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tReservations = await getTranslations({
    locale,
    namespace: "reservations",
  });

  return { title: tReservations("label") };
};

const ReservationsPage = async ({
  params,
  searchParams,
}: ReservationsPageProps) => {
  const [cookieStore, { locale }, { date: rawDate, organization }] =
    await Promise.all([cookies(), params, searchParams]);

  const selectedOrganization = await getResolvedAdminOrganization(organization);
  if (!selectedOrganization) notFound();

  const date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate ?? "") ? rawDate : undefined;

  if (organization !== selectedOrganization.slug || rawDate !== date) {
    const params = new URLSearchParams({
      organization: selectedOrganization.slug,
      ...(date && { date }),
    });

    redirect({ href: `/reservations?${params.toString()}`, locale });
  }

  const [memberRole, { data, error }] = await Promise.all([
    getMemberRole(selectedOrganization.id),
    settle(
      fetcher<AdminReservationsResponse>(
        `${getReservationsUrl(selectedOrganization.slug)}${date ? `?date=${date}` : ""}`,
        { headers: { cookie: cookieStore.toString() } },
      ),
    ),
  ]);
  if (error) return <ErrorAlert />;

  return (
    <Reservations
      canViewAuditLog={hasRolePermission(memberRole, { auditLog: ["read"] })}
      initialData={data}
      key={selectedOrganization.slug}
      organization={selectedOrganization}
    />
  );
};

export default ReservationsPage;
