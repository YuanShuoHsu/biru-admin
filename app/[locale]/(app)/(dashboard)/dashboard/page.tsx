// https://nextjs.org/docs/app/guides/interactive-apps#step-1-stream-slow-data-with-suspense

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import Checklists from "./Checklists";
import CurrentStatus, { type ActiveOrderCounts } from "./CurrentStatus";
import Maintenance from "./Maintenance";
import MyShifts from "./MyShifts";
import TodayShifts from "./TodayShifts";
import UnreadBulletin from "./UnreadBulletin";
import { MAINTENANCE_DUE_WITHIN_DAYS } from "./definitions";
import { SectionsStack } from "./styled";

import ErrorAlert from "@/components/ErrorAlert";

import { Alert } from "@mui/material";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import {
  getMyShiftsQuery,
  isShiftStarted,
} from "@/app/[locale]/(app)/(dashboard)/attendance/(tabs)/mine/shifts/definitions";
import OpenHandoverNotes from "@/app/[locale]/(app)/(dashboard)/bulletin/(tabs)/OpenHandoverNotes";

import type { AttendanceShift } from "@/types/attendance";
import type {
  Handbook,
  HandoverNoteListResponse,
  MyAnnouncement,
} from "@/types/bulletin";
import type { ChecklistRun } from "@/types/checklists";
import type { EquipmentMaintenanceDue } from "@/types/equipment";
import type { AdminOrderBoardColumn, OrderStatus } from "@/types/orders";

import {
  attendanceCalendarDate,
  attendanceCalendarRange,
  getAttendanceCalendarShifts,
  getAttendanceContext,
  getAttendancePunchableShifts,
  getAttendanceReviewCounts,
  getAttendanceShifts,
  sumDecisionCounts,
} from "@/utils/attendance";
import {
  getHandbookUrl,
  getHandoverNotesPageUrl,
  getMyAnnouncementsUrl,
} from "@/utils/bulletin";
import { type FetchResult, fetcher, settle } from "@/utils/fetcher";
import { getIngredients } from "@/utils/inventory";
import { getHref } from "@/utils/href";
import { getAdminOrderBoard } from "@/utils/orders";
import { hasRolePermission } from "@/utils/organizations";
import {
  getMemberRole,
  getResolvedAdminOrganization,
  getSession,
} from "@/utils/session";

interface DashboardPageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ organization?: string; range?: string }>;
}

export const generateMetadata = async ({
  params,
}: DashboardPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tDashboard = await getTranslations({ locale, namespace: "dashboard" });

  return { title: tDashboard("label") };
};

interface CurrentStatusContentProps {
  board: Promise<FetchResult<AdminOrderBoardColumn[]>>;
  lowStock: Promise<FetchResult<{ total: number }>>;
  organizationSlug: string;
  pendingRequests: Promise<FetchResult<number | null>>;
}

const CurrentStatusContent = async ({
  board: boardPromise,
  lowStock: lowStockPromise,
  organizationSlug,
  pendingRequests: pendingRequestsPromise,
}: CurrentStatusContentProps) => {
  const [boardResult, lowStockResult, pendingRequestsResult] =
    await Promise.all([boardPromise, lowStockPromise, pendingRequestsPromise]);

  if (boardResult.error || lowStockResult.error || pendingRequestsResult.error)
    return <ErrorAlert />;

  const countOrders = (status: OrderStatus) =>
    boardResult.data.find(({ orderStatus }) => orderStatus === status)?.orders
      .length ?? 0;

  const activeOrders: ActiveOrderCounts = {
    OrderPaymentDue: countOrders("OrderPaymentDue"),
    OrderPickupAvailable: countOrders("OrderPickupAvailable"),
    OrderProcessing: countOrders("OrderProcessing"),
  };

  return (
    <CurrentStatus
      activeOrders={activeOrders}
      lowStockCount={lowStockResult.data.total}
      organizationSlug={organizationSlug}
      pendingRequestCount={pendingRequestsResult.data ?? undefined}
    />
  );
};

const getMyShifts = async (
  organization: { id: string; slug: string },
  init: RequestInit,
) => {
  if (!(await getMemberRole(organization.id))) return null;

  const { employee } = await getAttendanceContext(organization.slug, init);

  if (employee?.status !== "active") return null;

  const [punchableShifts, { shifts }] = await Promise.all([
    getAttendancePunchableShifts(organization.slug, init),
    getAttendanceShifts(
      organization.slug,
      "me",
      getMyShiftsQuery("upcoming"),
      init,
    ),
  ]);

  return {
    nextShift: shifts.find((shift) => !isShiftStarted(shift)),
    punchableShifts,
  };
};

const getTodayShifts = async (organizationSlug: string, init: RequestInit) => {
  const { from, to } = attendanceCalendarRange("day", attendanceCalendarDate());

  const shifts = await getAttendanceCalendarShifts(
    organizationSlug,
    from.toISOString(),
    to.toISOString(),
    init,
  );

  return shifts
    .filter(({ status }) => status !== "cancelled")
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
};

interface TodayShiftsContentProps {
  todayShifts: Promise<FetchResult<AttendanceShift[]>>;
}

const TodayShiftsContent = async ({
  todayShifts: todayShiftsPromise,
}: TodayShiftsContentProps) => {
  const todayShiftsResult = await todayShiftsPromise;

  if (todayShiftsResult.error) return <ErrorAlert />;

  if (!todayShiftsResult.data.length) return null;

  return <TodayShifts shifts={todayShiftsResult.data} />;
};

interface MyShiftsContentProps {
  myShifts: Promise<
    FetchResult<{
      nextShift?: AttendanceShift;
      punchableShifts: AttendanceShift[];
    } | null>
  >;
  organizationSlug: string;
}

const MyShiftsContent = async ({
  myShifts: myShiftsPromise,
  organizationSlug,
}: MyShiftsContentProps) => {
  const myShiftsResult = await myShiftsPromise;

  if (myShiftsResult.error) return <ErrorAlert />;

  if (!myShiftsResult.data) return null;

  return (
    <MyShifts
      {...myShiftsResult.data}
      key={organizationSlug}
      organizationSlug={organizationSlug}
    />
  );
};

interface UnreadBulletinContentProps {
  announcements: Promise<FetchResult<MyAnnouncement[]>>;
  handbook: Promise<FetchResult<Handbook | null>>;
  organizationSlug: string;
}

const UnreadBulletinContent = async ({
  announcements: announcementsPromise,
  handbook: handbookPromise,
  organizationSlug,
}: UnreadBulletinContentProps) => {
  const [announcementsResult, handbookResult, tBulletin] = await Promise.all([
    announcementsPromise,
    handbookPromise,
    getTranslations("bulletin"),
  ]);

  if (announcementsResult.error || handbookResult.error) return <ErrorAlert />;

  return (
    <UnreadBulletin
      announcements={announcementsResult.data}
      handbookNeedsRead={!!handbookResult.data?.needsRead}
      heading={tBulletin("announcements.label")}
      key={organizationSlug}
      organizationSlug={organizationSlug}
    />
  );
};

interface HandoverNotesContentProps {
  handoverNotes: Promise<FetchResult<HandoverNoteListResponse | null>>;
  organizationSlug: string;
}

const HandoverNotesContent = async ({
  handoverNotes: handoverNotesPromise,
  organizationSlug,
}: HandoverNotesContentProps) => {
  const handoverNotesResult = await handoverNotesPromise;

  if (handoverNotesResult.error) return <ErrorAlert />;

  if (!handoverNotesResult.data) return null;

  return (
    <OpenHandoverNotes
      key={organizationSlug}
      notes={handoverNotesResult.data}
      organizationSlug={organizationSlug}
    />
  );
};

interface ChecklistsContentProps {
  checklistRuns: Promise<FetchResult<ChecklistRun[]>>;
}

const ChecklistsContent = async ({
  checklistRuns: checklistRunsPromise,
}: ChecklistsContentProps) => {
  const checklistRunsResult = await checklistRunsPromise;

  if (checklistRunsResult.error) return <ErrorAlert />;

  if (!checklistRunsResult.data.length) return null;

  return <Checklists runs={checklistRunsResult.data} />;
};

interface MaintenanceContentProps {
  dueTasks: Promise<FetchResult<EquipmentMaintenanceDue[]>>;
}

const MaintenanceContent = async ({
  dueTasks: dueTasksPromise,
}: MaintenanceContentProps) => {
  const dueTasksResult = await dueTasksPromise;

  if (dueTasksResult.error) return <ErrorAlert />;

  if (!dueTasksResult.data.length) return null;

  return <Maintenance dueTasks={dueTasksResult.data} />;
};

const DashboardContent = async ({
  params,
  searchParams,
}: DashboardPageProps) => {
  const [cookieStore, { locale }, { organization = "", range }] =
    await Promise.all([cookies(), params, searchParams]);

  // 每日摘要信與通知的連結帶期間，要開營運數據
  if (range)
    redirect({
      href: getHref("/dashboard/stats", { organization, range }),
      locale,
    });

  const fetchOptions = {
    headers: {
      cookie: cookieStore.toString(),
    },
  };

  const [session, selectedOrganization] = await Promise.all([
    getSession(),
    getResolvedAdminOrganization(organization),
  ]);
  const isAdmin = session?.user?.role === "admin";

  if (organization && !selectedOrganization) notFound();

  if (selectedOrganization && organization !== selectedOrganization.slug)
    redirect({
      href: getHref("/dashboard", { organization: selectedOrganization.slug }),
      locale,
    });

  const organizationSlug = selectedOrganization?.slug ?? "";
  const resolvedOrganizationId = selectedOrganization?.id;
  const openOrganizationSlug = selectedOrganization?.closedAt
    ? ""
    : organizationSlug;

  const myShifts = settle(
    selectedOrganization && !selectedOrganization.closedAt
      ? getMyShifts(selectedOrganization, fetchOptions)
      : Promise.resolve(null),
  );
  const announcements = settle(
    openOrganizationSlug
      ? fetcher<MyAnnouncement[]>(
          getMyAnnouncementsUrl(openOrganizationSlug),
          fetchOptions,
        )
      : Promise.resolve([]),
  );
  const handbook = settle(
    openOrganizationSlug
      ? fetcher<Handbook | null>(
          getHandbookUrl(openOrganizationSlug),
          fetchOptions,
        )
      : Promise.resolve(null),
  );
  const handoverNotes = settle(
    openOrganizationSlug
      ? fetcher<HandoverNoteListResponse>(
          getHandoverNotesPageUrl(openOrganizationSlug, false),
          fetchOptions,
        )
      : Promise.resolve(null),
  );
  const checklistRuns = settle(
    organizationSlug && !selectedOrganization?.closedAt
      ? fetcher<ChecklistRun[]>(
          `/api/organizations/${organizationSlug}/checklists/today`,
          fetchOptions,
        )
      : Promise.resolve([]),
  );
  const maintenanceDueTasks = settle(
    organizationSlug && !selectedOrganization?.closedAt
      ? fetcher<EquipmentMaintenanceDue[]>(
          `/api/organizations/${organizationSlug}/equipment/maintenance/due?withinDays=${MAINTENANCE_DUE_WITHIN_DAYS}`,
          fetchOptions,
        )
      : Promise.resolve([]),
  );
  const memberRole = settle(
    resolvedOrganizationId
      ? getMemberRole(resolvedOrganizationId)
      : Promise.resolve(null),
  );
  const [{ data: role }, tDashboard] = await Promise.all([
    memberRole,
    getTranslations("dashboard"),
  ]);
  const currentStatus = openOrganizationSlug &&
    (isAdmin || hasRolePermission(role, { revenue: ["read"] })) && {
      board: settle(getAdminOrderBoard(openOrganizationSlug, fetchOptions)),
      lowStock: settle(
        getIngredients(openOrganizationSlug, { pageSize: 1 }, fetchOptions, {
          lowStock: true,
        }),
      ),
      pendingRequests: settle(
        hasRolePermission(role, { attendanceRequest: ["read"] })
          ? getAttendanceReviewCounts(openOrganizationSlug, fetchOptions).then(
              sumDecisionCounts,
            )
          : Promise.resolve(null),
      ),
    };
  const todayShifts = settle(
    openOrganizationSlug && hasRolePermission(role, { shift: ["read"] })
      ? getTodayShifts(openOrganizationSlug, fetchOptions)
      : Promise.resolve([]),
  );

  return (
    <SectionsStack>
      {!openOrganizationSlug && (
        <Alert severity="info">{tDashboard("today.empty")}</Alert>
      )}
      {currentStatus && (
        <Suspense fallback={<CurrentStatus loading />}>
          <CurrentStatusContent
            {...currentStatus}
            organizationSlug={openOrganizationSlug}
          />
        </Suspense>
      )}
      <Suspense>
        <ChecklistsContent checklistRuns={checklistRuns} />
      </Suspense>
      <Suspense>
        <HandoverNotesContent
          handoverNotes={handoverNotes}
          organizationSlug={organizationSlug}
        />
      </Suspense>
      <Suspense>
        <MaintenanceContent dueTasks={maintenanceDueTasks} />
      </Suspense>
      {openOrganizationSlug && (
        <Suspense>
          <UnreadBulletinContent
            announcements={announcements}
            handbook={handbook}
            organizationSlug={openOrganizationSlug}
          />
        </Suspense>
      )}
      <Suspense>
        <MyShiftsContent
          myShifts={myShifts}
          organizationSlug={organizationSlug}
        />
      </Suspense>
      <Suspense>
        <TodayShiftsContent todayShifts={todayShifts} />
      </Suspense>
    </SectionsStack>
  );
};

const DashboardPage = (props: DashboardPageProps) => (
  <Suspense
    fallback={
      <SectionsStack>
        <CurrentStatus loading />
      </SectionsStack>
    }
  >
    <DashboardContent {...props} />
  </Suspense>
);

export default DashboardPage;
