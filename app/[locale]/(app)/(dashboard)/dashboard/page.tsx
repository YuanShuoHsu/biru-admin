// https://nextjs.org/docs/app/guides/interactive-apps#step-1-stream-slow-data-with-suspense

import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import BreakEven from "./BreakEven";
import Checklists from "./Checklists";
import Coupons from "./Coupons";
import Maintenance from "./Maintenance";
import Menus, { type MenuItemSales } from "./Menus";
import MoreCharts from "./MoreCharts";
import MyShifts from "./MyShifts";
import Orders from "./Orders";
import Overview from "./Overview";
import PendingReviews from "./PendingReviews";
import RefreshOnReturn from "./RefreshOnReturn";
import TodayShifts from "./TodayShifts";
import UnreadBulletin from "./UnreadBulletin";
import Waitlist from "./Waitlist";
import {
  DASHBOARD_RANGES,
  type DashboardLinkPeriod,
  type DashboardRange,
  MAINTENANCE_DUE_WITHIN_DAYS,
  resolveDashboardRange,
} from "./definitions";
import { SectionsStack } from "./styled";

import ErrorAlert from "@/components/ErrorAlert";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import {
  getMyShiftsQuery,
  isShiftStarted,
} from "@/app/[locale]/(app)/(dashboard)/attendance/(tabs)/mine/shifts/definitions";
import OpenHandoverNotes from "@/app/[locale]/(app)/(dashboard)/bulletin/(tabs)/OpenHandoverNotes";
import {
  MONTH_FORMAT,
  storeToday,
} from "@/app/[locale]/(app)/(dashboard)/reports/definitions";

import { Grid, Typography } from "@mui/material";

import type { UserStatsResponse } from "@/types/admins";
import type {
  AttendanceReviewCounts,
  AttendanceShift,
} from "@/types/attendance";
import type {
  Handbook,
  HandoverNoteListResponse,
  MyAnnouncement,
} from "@/types/bulletin";
import type { ChecklistRun } from "@/types/checklists";
import type { EquipmentMaintenanceDue } from "@/types/equipment";
import type { OrderMenu } from "@/types/menus";
import type { MenuItemSalesResponse, OrderStatsResponse } from "@/types/orders";
import type { OrganizationStats } from "@/types/organizations";
import type { BreakEvenReportResponse } from "@/types/reports";
import type { WaitlistStats, WaitlistStatusResponse } from "@/types/waitlist";

import {
  attendanceCalendarDate,
  attendanceCalendarRange,
  attendancePath,
  getAttendanceCalendarShifts,
  getAttendanceContext,
  getAttendancePunchableShifts,
  getAttendanceShifts,
} from "@/utils/attendance";
import {
  getHandbookUrl,
  getHandoverNotesPageUrl,
  getMyAnnouncementsUrl,
} from "@/utils/bulletin";
import {
  getChangePercent,
  getDashboardPeriod,
  getMoneyTrend,
  sumOf,
} from "@/utils/dashboard";
import { type FetchResult, fetcher, settle } from "@/utils/fetcher";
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

interface OverviewContentProps {
  currency: string;
  elapsedBuckets: number;
  isAdmin: boolean;
  linkPeriod: DashboardLinkPeriod;
  orderStats: Promise<FetchResult<OrderStatsResponse | null>>;
  organizationStats: Promise<FetchResult<OrganizationStats>>;
  range: DashboardRange;
  userStats: Promise<FetchResult<UserStatsResponse | null>>;
}

const OverviewContent = async ({
  currency,
  elapsedBuckets,
  isAdmin,
  linkPeriod,
  orderStats: orderStatsPromise,
  organizationStats: organizationStatsPromise,
  range,
  userStats: userStatsPromise,
}: OverviewContentProps) => {
  const [userStatsResult, organizationStatsResult, orderStatsResult] =
    await Promise.all([
      userStatsPromise,
      organizationStatsPromise,
      orderStatsPromise,
    ]);

  if (
    userStatsResult.error ||
    organizationStatsResult.error ||
    orderStatsResult.error
  )
    return <ErrorAlert />;

  const userStats = userStatsResult.data;
  const organizationStats = organizationStatsResult.data;
  const orderStats = orderStatsResult.data;

  const orderBuckets = orderStats?.buckets ?? [];

  const ordersTrendData = orderBuckets.length
    ? orderBuckets.map(({ orders }) => orders)
    : Array<number>(DASHBOARD_RANGES[range].buckets).fill(0);
  const usersTrendData = (userStats?.buckets ?? []).map(({ users }) => users);
  const organizationsTrendData = organizationStats.buckets.map(
    ({ organizations }) => organizations,
  );

  return (
    <Overview
      currency={currency}
      elapsedBuckets={elapsedBuckets}
      isAdmin={isAdmin}
      linkPeriod={linkPeriod}
      range={range}
      trendStarts={organizationStats.buckets.map(({ start }) => start)}
      stats={{
        totalUsers: userStats?.total ?? null,
        subscribedUsers: userStats?.subscribed ?? null,
        totalOrganizations: organizationStats.total,
        totalOrders: orderStats?.lifetimeOrders ?? 0,
        ordersTrend: {
          data: ordersTrendData,
          percent: getChangePercent(
            orderStats?.previous.orders ?? 0,
            sumOf(ordersTrendData),
          ),
        },
        revenueTrend: getMoneyTrend(orderStats, "revenue"),
        usersTrend: userStats && {
          data: usersTrendData,
          percent: getChangePercent(userStats.previous, sumOf(usersTrendData)),
        },
        organizationsTrend: {
          data: organizationsTrendData,
          percent: getChangePercent(
            organizationStats.previous,
            sumOf(organizationsTrendData),
          ),
        },
      }}
    />
  );
};

interface OrdersContentProps {
  elapsedBuckets: number;
  linkPeriod: DashboardLinkPeriod;
  orderStats: Promise<FetchResult<OrderStatsResponse | null>>;
  range: DashboardRange;
}

const OrdersContent = async ({
  elapsedBuckets,
  linkPeriod,
  orderStats: orderStatsPromise,
  range,
}: OrdersContentProps) => {
  const orderStatsResult = await orderStatsPromise;

  if (orderStatsResult.error) return <ErrorAlert />;

  return (
    <Orders
      elapsedBuckets={elapsedBuckets}
      linkPeriod={linkPeriod}
      orderStats={orderStatsResult.data}
      range={range}
    />
  );
};

interface MenusContentProps {
  linkPeriod: DashboardLinkPeriod;
  orderMenu: Promise<FetchResult<OrderMenu | null>>;
  orderStats: Promise<FetchResult<OrderStatsResponse | null>>;
  range: DashboardRange;
  sales: Promise<FetchResult<MenuItemSalesResponse[]>>;
}

const MenusContent = async ({
  linkPeriod,
  orderMenu: orderMenuPromise,
  orderStats: orderStatsPromise,
  range,
  sales: salesPromise,
}: MenusContentProps) => {
  const [orderMenuResult, orderStatsResult, salesResult] = await Promise.all([
    orderMenuPromise,
    orderStatsPromise,
    salesPromise,
  ]);

  if (orderMenuResult.error || orderStatsResult.error || salesResult.error)
    return <ErrorAlert />;

  const orderMenu = orderMenuResult.data;
  const sales = salesResult.data;

  const menuItems = (orderMenu?.sections || []).flatMap(
    ({ menuItems }) => menuItems,
  );
  const nameByMenuItemId = new Map(menuItems.map(({ id, name }) => [id, name]));

  const soldItems = sales.filter(({ sold }) => sold > 0);

  const topItems: MenuItemSales[] = soldItems
    .sort((a, b) => b.sold - a.sold)
    .slice(0, 10)
    .map(({ menuItemId, menuItemName, sold }) => ({
      id: menuItemId,
      name: nameByMenuItemId.get(menuItemId) ?? menuItemName,
      quantity: sold,
    }));

  const soldByMenuItemId = new Map(
    soldItems.map(({ menuItemId, sold }) => [menuItemId, sold]),
  );

  const topItemIds = new Set(topItems.map(({ id }) => id));

  const slowItems: MenuItemSales[] = menuItems
    .filter(({ id }) => !topItemIds.has(id))
    .map(({ id, name }) => ({
      id,
      name,
      quantity: soldByMenuItemId.get(id) || 0,
    }))
    .sort((a, b) => a.quantity - b.quantity)
    .slice(0, 10);

  return (
    <Menus
      linkPeriod={linkPeriod}
      orderStats={orderStatsResult.data}
      range={range}
      slowItems={slowItems}
      topItems={topItems}
    />
  );
};

interface CouponsContentProps {
  currency: string;
  elapsedBuckets: number;
  linkPeriod: DashboardLinkPeriod;
  orderStats: Promise<FetchResult<OrderStatsResponse | null>>;
  range: DashboardRange;
}

const CouponsContent = async ({
  currency,
  elapsedBuckets,
  linkPeriod,
  orderStats: orderStatsPromise,
  range,
}: CouponsContentProps) => {
  const orderStatsResult = await orderStatsPromise;

  if (orderStatsResult.error) return <ErrorAlert />;

  return (
    <Coupons
      currency={currency}
      elapsedBuckets={elapsedBuckets}
      linkPeriod={linkPeriod}
      orderStats={orderStatsResult.data}
      range={range}
    />
  );
};

interface WaitlistContentProps {
  linkPeriod: DashboardLinkPeriod;
  range: DashboardRange;
  waitlist: Promise<
    [
      FetchResult<WaitlistStats | null>,
      FetchResult<WaitlistStatusResponse | null>,
    ]
  >;
}

const WaitlistContent = async ({
  linkPeriod,
  range,
  waitlist: waitlistPromise,
}: WaitlistContentProps) => {
  const [waitlistStatsResult, waitlistStatusResult] = await waitlistPromise;

  if (waitlistStatsResult.error || waitlistStatusResult.error)
    return <ErrorAlert />;

  const waitlistStats = waitlistStatsResult.data;
  const waitlistStatus = waitlistStatusResult.data;

  if (!waitlistStats || !(waitlistStatus?.enabled || waitlistStats.total))
    return null;

  return (
    <Waitlist linkPeriod={linkPeriod} range={range} waitlist={waitlistStats} />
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

const getAttendanceReviewCount = async (
  organizationSlug: string,
  init: RequestInit,
) =>
  sumOf(
    Object.values(
      await fetcher<AttendanceReviewCounts>(
        attendancePath(organizationSlug, "org", "review-counts"),
        init,
      ),
    ),
  );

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

interface TodayContentProps {
  checklistRuns: Promise<FetchResult<ChecklistRun[]>>;
  dueTasks: Promise<FetchResult<EquipmentMaintenanceDue[]>>;
  label: string;
  pendingReviews: Promise<FetchResult<number>>;
  todayShifts: Promise<FetchResult<AttendanceShift[]>>;
}

const TodayContent = async ({
  checklistRuns: checklistRunsPromise,
  dueTasks: dueTasksPromise,
  label,
  pendingReviews: pendingReviewsPromise,
  todayShifts: todayShiftsPromise,
}: TodayContentProps) => {
  const [
    checklistRunsResult,
    dueTasksResult,
    pendingReviewsResult,
    todayShiftsResult,
  ] = await Promise.all([
    checklistRunsPromise,
    dueTasksPromise,
    pendingReviewsPromise,
    todayShiftsPromise,
  ]);

  const checklistRuns = checklistRunsResult.data ?? [];
  const dueTasks = dueTasksResult.data ?? [];
  const pendingReviews = pendingReviewsResult.data ?? 0;
  const todayShifts = todayShiftsResult.data ?? [];

  const hasError = !!(
    checklistRunsResult.error ||
    dueTasksResult.error ||
    pendingReviewsResult.error ||
    todayShiftsResult.error
  );
  const hasCards = !!(
    checklistRuns.length ||
    dueTasks.length ||
    pendingReviews ||
    todayShifts.length
  );

  if (!hasError && !hasCards) return null;

  return (
    <>
      <Typography component="h2" variant="h6">
        {label}
      </Typography>
      {hasError && <ErrorAlert />}
      {hasCards && (
        <Grid container spacing={2}>
          {!!todayShifts.length && <TodayShifts shifts={todayShifts} />}
          {!!pendingReviews && <PendingReviews count={pendingReviews} />}
          {!!checklistRuns.length && <Checklists runs={checklistRuns} />}
          {!!dueTasks.length && <Maintenance dueTasks={dueTasks} />}
        </Grid>
      )}
    </>
  );
};

interface BreakEvenContentProps {
  breakEven: Promise<FetchResult<BreakEvenReportResponse | null>>;
  currency: string;
  organizationSlug: string;
}

const BreakEvenContent = async ({
  breakEven: breakEvenPromise,
  currency,
  organizationSlug,
}: BreakEvenContentProps) => {
  const breakEvenResult = await breakEvenPromise;

  if (breakEvenResult.error) return <ErrorAlert />;

  if (!breakEvenResult.data) return null;

  return (
    <BreakEven
      breakEven={breakEvenResult.data}
      currency={currency}
      organizationSlug={organizationSlug}
    />
  );
};

const DashboardContent = async ({
  params,
  searchParams,
}: DashboardPageProps) => {
  const [cookieStore, { locale }, { organization = "", range: rangeParam }] =
    await Promise.all([cookies(), params, searchParams]);

  const tDashboard = await getTranslations({ locale, namespace: "dashboard" });

  const range = resolveDashboardRange(rangeParam);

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

  if (selectedOrganization && organization !== selectedOrganization.slug) {
    const params = new URLSearchParams({
      organization: selectedOrganization.slug,
      range,
    });

    redirect({ href: `/dashboard?${params.toString()}`, locale });
  }

  const organizationSlug = selectedOrganization?.slug ?? "";
  const resolvedOrganizationId = selectedOrganization?.id;
  const currency = selectedOrganization?.currency ?? "";

  const { elapsedBuckets, periodStart, periodEnd, since, statsQuery, until } =
    getDashboardPeriod(range);
  const linkPeriod = { organization: organizationSlug, since, until };

  const myShifts = settle(
    selectedOrganization && !selectedOrganization.closedAt
      ? getMyShifts(selectedOrganization, fetchOptions)
      : Promise.resolve(null),
  );
  const attendanceRole =
    selectedOrganization && !selectedOrganization.closedAt
      ? getMemberRole(selectedOrganization.id)
      : Promise.resolve(null);
  const pendingReviews = settle(
    attendanceRole.then((role) =>
      hasRolePermission(role, { attendanceRequest: ["read"] })
        ? getAttendanceReviewCount(organizationSlug, fetchOptions)
        : 0,
    ),
  );
  const todayShifts = settle(
    attendanceRole.then((role) =>
      hasRolePermission(role, { shift: ["read"] })
        ? getTodayShifts(organizationSlug, fetchOptions)
        : [],
    ),
  );
  const openOrganizationSlug = selectedOrganization?.closedAt
    ? ""
    : organizationSlug;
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
  const userStats = settle(
    isAdmin
      ? fetcher<UserStatsResponse>(
          `/api/users/stats?${statsQuery}`,
          fetchOptions,
        )
      : Promise.resolve(null),
  );
  const organizationStats = settle(
    fetcher<OrganizationStats>(
      `/api/users/me/organization-stats?${statsQuery}`,
      fetchOptions,
    ),
  );
  const orderStats = settle(
    organizationSlug
      ? fetcher<OrderStatsResponse>(
          `/api/organizations/${organizationSlug}/order-stats?${statsQuery}`,
          fetchOptions,
        )
      : Promise.resolve(null),
  );
  const orderMenu = settle(
    resolvedOrganizationId
      ? fetcher<OrderMenu | null>(
          `/api/organizations/${resolvedOrganizationId}/order-menu?lang=${locale}`,
          fetchOptions,
        )
      : Promise.resolve(null),
  );
  const sales = settle(
    organizationSlug
      ? fetcher<MenuItemSalesResponse[]>(
          `/api/organizations/${organizationSlug}/menu-item-sales?since=${periodStart.toISOString()}&until=${periodEnd.toISOString()}`,
          fetchOptions,
        )
      : Promise.resolve([]),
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
    resolvedOrganizationId && !isAdmin
      ? getMemberRole(resolvedOrganizationId)
      : Promise.resolve(null),
  );
  const breakEven = memberRole.then(({ data: role, error }) => {
    if (error) return { error };

    return settle(
      organizationSlug &&
        !selectedOrganization?.closedAt &&
        (isAdmin || hasRolePermission(role, { operatingCost: ["read"] }))
        ? fetcher<BreakEvenReportResponse>(
            `/api/organizations/${organizationSlug}/reports/break-even?month=${storeToday().format(MONTH_FORMAT)}&limit=1`,
            { headers: { ...fetchOptions.headers, "Accept-Language": locale } },
          )
        : Promise.resolve(null),
    );
  });
  const waitlist = memberRole.then(({ data: memberRole, error }) => {
    if (error) return Promise.all([{ error }, { error }]);

    const canViewWaitlist =
      !!organizationSlug &&
      (isAdmin || hasRolePermission(memberRole, { waitlist: ["read"] }));

    return Promise.all([
      settle(
        canViewWaitlist
          ? fetcher<WaitlistStats>(
              `/api/organizations/${organizationSlug}/waitlist/stats?since=${periodStart.toISOString()}&until=${periodEnd.toISOString()}`,
              fetchOptions,
            )
          : Promise.resolve(null),
      ),
      settle(
        canViewWaitlist
          ? fetcher<WaitlistStatusResponse>(
              `/api/organizations/${organizationSlug}/waitlist`,
              fetchOptions,
            )
          : Promise.resolve(null),
      ),
    ]);
  });

  return (
    <SectionsStack className="group-has-data-pending:opacity-50">
      <RefreshOnReturn />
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
        <HandoverNotesContent
          handoverNotes={handoverNotes}
          organizationSlug={organizationSlug}
        />
      </Suspense>
      <Suspense>
        <TodayContent
          checklistRuns={checklistRuns}
          dueTasks={maintenanceDueTasks}
          label={tDashboard("stats.period.today")}
          pendingReviews={pendingReviews}
          todayShifts={todayShifts}
        />
      </Suspense>
      <Suspense fallback={<Overview isAdmin={isAdmin} loading range={range} />}>
        <OverviewContent
          currency={currency}
          elapsedBuckets={elapsedBuckets}
          isAdmin={isAdmin}
          linkPeriod={linkPeriod}
          orderStats={orderStats}
          organizationStats={organizationStats}
          range={range}
          userStats={userStats}
        />
      </Suspense>
      <Suspense>
        <BreakEvenContent
          breakEven={breakEven}
          currency={currency}
          organizationSlug={organizationSlug}
        />
      </Suspense>
      <MoreCharts>
        <Suspense fallback={<Orders loading range={range} />}>
          <OrdersContent
            elapsedBuckets={elapsedBuckets}
            linkPeriod={linkPeriod}
            orderStats={orderStats}
            range={range}
          />
        </Suspense>
        <Suspense fallback={<Menus loading range={range} />}>
          <MenusContent
            linkPeriod={linkPeriod}
            orderMenu={orderMenu}
            orderStats={orderStats}
            range={range}
            sales={sales}
          />
        </Suspense>
        <Suspense fallback={<Coupons loading range={range} />}>
          <CouponsContent
            currency={currency}
            elapsedBuckets={elapsedBuckets}
            linkPeriod={linkPeriod}
            orderStats={orderStats}
            range={range}
          />
        </Suspense>
        <Suspense>
          <WaitlistContent
            linkPeriod={linkPeriod}
            range={range}
            waitlist={waitlist}
          />
        </Suspense>
      </MoreCharts>
    </SectionsStack>
  );
};

const DashboardPage = (props: DashboardPageProps) => (
  <Suspense
    fallback={
      <SectionsStack>
        <Overview loading />
      </SectionsStack>
    }
  >
    <DashboardContent {...props} />
  </Suspense>
);

export default DashboardPage;
