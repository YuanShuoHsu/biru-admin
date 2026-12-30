"use client";

import {
  type MessageKeys,
  type Messages,
  type NestedKeyOf,
  useLocale,
  useTranslations,
} from "next-intl";
import { useParams, useSearchParams } from "next/navigation";
import useSWR from "swr";

import { ATTENDANCE_NAV_GROUPS } from "@/constants/attendance";
import { DEFAULT_PAGINATION_QUERY } from "@/constants/pagination";

import { resolveDashboardRange } from "@/app/[locale]/(app)/(dashboard)/dashboard/definitions";
import {
  resolveQuantInterval,
  resolveQuantSymbol,
} from "@/app/[locale]/(app)/(dashboard)/quant/(tabs)/market/definitions";

import { useSelectedOrganizationSlug } from "@/hooks/organizations";

import { usePathname } from "@/i18n/navigation";

import { authClient } from "@/lib/auth-client";

import {
  AccountBalance,
  AccountBalanceWallet,
  AccountCircle,
  AddCard,
  AdminPanelSettings,
  Apartment,
  Assessment,
  Assignment,
  AssignmentReturn,
  AutoStories,
  Badge,
  Block,
  Business,
  CalendarMonth,
  Campaign,
  CandlestickChart,
  CardGiftcard,
  CardMembership,
  Category,
  Celebration,
  Checklist,
  CoffeeMaker,
  ConfirmationNumber,
  ContentPaste,
  Dashboard,
  DeliveryDining,
  Description,
  Devices,
  Diversity3,
  EditNote,
  Email,
  EmojiEvents,
  EventAvailable,
  EventBusy,
  EventNote,
  EventRepeat,
  EventSeat,
  FactCheck,
  Fastfood,
  FolderShared,
  Gavel,
  Group,
  Groups,
  Handshake,
  HelpOutlined,
  History,
  HourglassTop,
  HowToReg,
  Inbox,
  Inventory,
  Inventory2,
  Kitchen,
  LibraryBooks,
  ListAlt,
  LocalCafe,
  LocalOffer,
  LocalShipping,
  LocationOn,
  LockReset,
  Login,
  LunchDining,
  Mail,
  ManageAccounts,
  ManageSearch,
  MenuBook,
  MoveToInbox,
  MyLocation,
  Payments,
  PendingActions,
  People,
  Percent,
  Person,
  PersonAdd,
  PhotoLibrary,
  PlaylistAddCheck,
  PointOfSale,
  Policy,
  PriceChange,
  PunchClock,
  RateReview,
  ReceiptLong,
  ReportProblem,
  RequestQuote,
  RestoreFromTrash,
  Rule,
  Scale,
  Schedule,
  Security,
  Sell,
  Settings,
  ShoppingCart,
  SmartToy,
  SoupKitchen,
  SportsEsports,
  Stars,
  Storefront,
  SwapHoriz,
  SwapVert,
  TableBar,
  TableRestaurant,
  TabletMac,
  Today,
  Tune,
  ViewCarousel,
  ViewInAr,
  ViewKanban,
  VpnKey,
} from "@mui/icons-material";
import type { SvgIconProps } from "@mui/material";

import type { CashDevice } from "@/types/cashDevices";
import type {
  CatalogItem,
  CatalogModifier,
  CatalogModifierGroup,
  CatalogSection,
  StoreCatalogModifierListResponse,
  StoreCatalogSectionListResponse,
} from "@/types/catalog";
import type { Coupon } from "@/types/coupons";
import type { EmailCampaignListResponse } from "@/types/emailCampaigns";
import type { Ingredient, Supplier } from "@/types/inventory";
import type { MenuItem } from "@/types/menus";
import type { NavItem } from "@/types/navItem";
import type { AdminOrderResponse } from "@/types/orders";
import type { Partner, PartnerCommissionPlan } from "@/types/partners";
import type { PrepaidPlan } from "@/types/prepaid";
import type { Promotion } from "@/types/promotions";
import type { QuantBot } from "@/types/quant";
import type { RouteParams } from "@/types/routeParams";
import type { WaitlistTicketDetailResponse } from "@/types/waitlist";

import {
  attendanceCalendarDate,
  DEFAULT_ATTENDANCE_SCHEDULE_VIEW,
  getAttendanceNavPath,
} from "@/utils/attendance";
import { EMAIL_CAMPAIGNS_PATH } from "@/utils/emailCampaigns";
import { toFetchError } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";
import { getHref } from "@/utils/href";
import { localize } from "@/utils/locale";
import { getOrganizationLabel } from "@/utils/organizations";

type MessageKey = MessageKeys<Messages, NestedKeyOf<Messages>>;

type RouteQuery =
  | "back"
  | "date"
  | "interval"
  | "month"
  | "organization"
  | "page"
  | "pageSize"
  | "range"
  | "redirectTo"
  | "symbol"
  | "view";

interface Route {
  children?: Route[];
  icon?: React.ComponentType<SvgIconProps>;
  label?: MessageKey;
  query?: readonly RouteQuery[];
  segment: string;
  to?: string | null;
}

const auditLogsRoute: Route = {
  icon: History,
  label: "audit.title",
  query: ["organization", "page", "pageSize"],
  segment: "audit-logs",
};

const recipeRoute: Route = {
  children: [
    {
      children: [auditLogsRoute],
      icon: Scale,
      label: "inventory.recipes.ingredients.label",
      query: ["organization", "page", "pageSize"],
      segment: "[recipeId]",
    },
  ],
  icon: SoupKitchen,
  label: "inventory.recipes.label",
  query: ["organization"],
  segment: "ingredients",
};

const routes: Route[] = [
  {
    icon: Dashboard,
    label: "dashboard.label",
    query: ["organization", "range"],
    segment: "dashboard",
  },
  {
    children: [
      {
        children: [
          {
            icon: HowToReg,
            label: "attendance.mine.label",
            query: ["organization"],
            segment: "shifts",
          },
          {
            icon: PendingActions,
            label: "attendance.requests.label",
            query: ["organization"],
            segment: "requests",
          },
          {
            icon: RequestQuote,
            label: "attendance.payslips.label",
            query: ["organization"],
            segment: "payslips",
          },
        ],
        icon: Person,
        label: "attendance.groups.mine",
        segment: "mine",
        to: null,
      },
      {
        children: [
          {
            icon: CalendarMonth,
            label: "attendance.schedule.label",
            query: ["date", "organization", "view"],
            segment: "calendar",
          },
          {
            children: [
              {
                children: [auditLogsRoute],
                icon: EventNote,
                label: "audit.resource.shift",
                segment: "[shiftId]",
                to: null,
              },
            ],
            icon: EventNote,
            label: "attendance.shifts.label",
            query: ["organization", "page", "pageSize"],
            segment: "shifts",
          },
          {
            icon: EventAvailable,
            label: "attendance.availability.storeLabel",
            query: ["organization"],
            segment: "availability",
          },
          {
            children: [
              {
                children: [auditLogsRoute],
                icon: Schedule,
                label: "audit.resource.shiftType",
                segment: "[shiftTypeId]",
                to: null,
              },
            ],
            icon: Schedule,
            label: "attendance.shiftTypes.label",
            query: ["organization", "page", "pageSize"],
            segment: "shift-types",
          },
        ],
        segment: "schedule",
        to: null,
      },
      {
        children: [
          {
            children: [
              {
                children: [auditLogsRoute],
                icon: AccountBalanceWallet,
                label: "audit.resource.leaveBalance",
                segment: "[balanceId]",
                to: null,
              },
            ],
            icon: AccountBalanceWallet,
            label: "attendance.balances.label",
            query: ["organization", "page", "pageSize"],
            segment: "balances",
          },
          {
            children: [
              {
                children: [auditLogsRoute],
                icon: FolderShared,
                label: "audit.resource.leaveCase",
                segment: "[leaveCaseId]",
                to: null,
              },
            ],
            icon: FolderShared,
            label: "attendance.leaveCases.label",
            query: ["organization", "page", "pageSize"],
            segment: "cases",
          },
          {
            icon: EventNote,
            label: "attendance.employeeLeaves.label",
            query: ["organization", "page", "pageSize"],
            segment: "employees",
          },
          {
            icon: Description,
            label: "attendance.annualLeaveNotices.storeLabel",
            query: ["organization", "page", "pageSize"],
            segment: "annual-leave-notices",
          },
          {
            children: [
              {
                children: [auditLogsRoute],
                icon: Category,
                label: "audit.resource.leaveType",
                segment: "[leaveTypeId]",
                to: null,
              },
            ],
            icon: Category,
            label: "attendance.leaveTypes.label",
            query: ["organization", "page", "pageSize"],
            segment: "leave-types",
          },
        ],
        segment: "leave",
        to: null,
      },
      {
        children: [
          {
            children: [
              {
                children: [
                  {
                    children: [auditLogsRoute],
                    icon: Payments,
                    label: "audit.resource.payslip",
                    segment: "[statementId]",
                    to: null,
                  },
                ],
                icon: Payments,
                label: "attendance.payroll.records",
                query: ["organization", "page", "pageSize"],
                segment: "records",
              },
            ],
            icon: Payments,
            label: "attendance.payslips.storeLabel",
            query: ["organization"],
            segment: "statements",
          },
          {
            children: [
              {
                children: [auditLogsRoute],
                icon: ReceiptLong,
                label: "audit.resource.taxIdentity",
                segment: "[employeeId]",
                to: null,
              },
            ],
            icon: ReceiptLong,
            label: "attendance.withholding.storeLabel",
            query: ["organization"],
            segment: "withholding",
          },
          {
            children: [
              {
                children: [auditLogsRoute],
                icon: AddCard,
                label: "audit.resource.earningType",
                segment: "[earningTypeId]",
                to: null,
              },
            ],
            icon: AddCard,
            label: "attendance.earningTypes.label",
            query: ["organization", "page", "pageSize"],
            segment: "earning-types",
          },
        ],
        icon: AccountBalance,
        label: "attendance.groups.payroll",
        segment: "payroll",
        to: null,
      },
      {
        children: [
          {
            icon: MyLocation,
            label: "attendance.settings.label",
            query: ["organization"],
            segment: "general",
          },
          {
            children: [
              {
                children: [auditLogsRoute],
                icon: Badge,
                label: "attendance.employee",
                query: ["organization"],
                segment: "[employeeId]",
              },
            ],
            icon: Badge,
            label: "attendance.employees.label",
            query: ["organization", "page", "pageSize"],
            segment: "employees",
          },
        ],
        icon: Settings,
        label: "attendance.groups.settings",
        segment: "settings",
        to: null,
      },
      {
        children: [
          {
            children: [
              {
                children: [auditLogsRoute],
                icon: FactCheck,
                label: "audit.resource.attendanceRequest",
                segment: "[requestId]",
                to: null,
              },
            ],
            icon: FactCheck,
            label: "attendance.reviews.label",
            query: ["organization", "page", "pageSize"],
            segment: "requests",
          },
          {
            children: [
              {
                children: [auditLogsRoute],
                icon: EventRepeat,
                label: "audit.resource.holidaySubstitute",
                segment: "[substituteId]",
                to: null,
              },
            ],
            icon: EventRepeat,
            label: "attendance.holidaySubstitutes.label",
            query: ["organization", "page", "pageSize"],
            segment: "holiday-substitutes",
          },
          {
            children: [
              {
                children: [auditLogsRoute],
                icon: AssignmentReturn,
                label: "audit.resource.parentalReturn",
                segment: "[parentalReturnId]",
                to: null,
              },
            ],
            icon: AssignmentReturn,
            label: "attendance.parentalReturns.storeLabel",
            query: ["organization", "page", "pageSize"],
            segment: "parental-returns",
          },
        ],
        icon: Inbox,
        label: "attendance.groups.pending",
        query: ["organization"],
        segment: "pending",
      },
      {
        icon: CalendarMonth,
        label: "attendance.groups.roster",
        segment: "roster",
        to: null,
      },
      {
        icon: People,
        label: "attendance.groups.employees",
        segment: "employees",
        to: null,
      },
    ],
    icon: PunchClock,
    label: "attendance.label",
    segment: "attendance",
    to: null,
  },
  {
    children: [
      {
        icon: ViewKanban,
        label: "orders.board.title",
        query: ["organization"],
        segment: "board",
      },
      {
        icon: SoupKitchen,
        label: "orders.kitchen.title",
        query: ["organization"],
        segment: "kitchen",
      },
      {
        children: [
          {
            children: [auditLogsRoute],
            icon: ReceiptLong,
            segment: "[orderId]",
            to: null,
          },
        ],
        icon: ReceiptLong,
        label: "orders.list.label",
        query: ["organization", "page", "pageSize"],
        segment: "list",
      },
      {
        icon: RateReview,
        label: "orders.reviews.label",
        query: ["organization", "page", "pageSize"],
        segment: "reviews",
      },
      {
        icon: CardMembership,
        label: "prepaid.purchases.label",
        query: ["organization", "page", "pageSize"],
        segment: "prepaid",
      },
    ],
    icon: Assignment,
    label: "orders.label",
    segment: "orders",
    to: null,
  },
  {
    children: [
      auditLogsRoute,
      {
        children: [
          {
            children: [auditLogsRoute, recipeRoute],
            icon: Fastfood,
            segment: "[menuItemId]",
            to: null,
          },
        ],
        icon: Sell,
        label: "menus.listings.label",
        query: ["organization", "page", "pageSize"],
        segment: "listings",
      },
      {
        children: [
          {
            children: [auditLogsRoute, recipeRoute],
            icon: Checklist,
            segment: "[modifierId]",
            to: null,
          },
        ],
        icon: Tune,
        label: "menus.modifiers.label",
        query: ["organization"],
        segment: "modifiers",
      },
      {
        children: [
          {
            children: [auditLogsRoute],
            icon: ListAlt,
            segment: "[sectionId]",
            to: null,
          },
        ],
        icon: Category,
        label: "menus.sections.label",
        query: ["organization"],
        segment: "sections",
      },
    ],
    icon: MenuBook,
    label: "menus.label",
    segment: "menus",
    to: null,
  },
  {
    children: [
      {
        children: [
          {
            children: [
              auditLogsRoute,
              {
                icon: Inventory2,
                label: "inventory.lots.label",
                query: ["organization"],
                segment: "lots",
              },
              {
                icon: PriceChange,
                label: "inventory.priceHistory.label",
                query: ["organization", "page", "pageSize"],
                segment: "price-history",
              },
              {
                icon: SwapVert,
                label: "inventory.transactions.label",
                query: ["organization", "page", "pageSize"],
                segment: "transactions",
              },
            ],
            icon: Kitchen,
            segment: "[ingredientId]",
            to: null,
          },
        ],
        icon: Kitchen,
        label: "inventory.ingredients.label",
        query: ["organization", "page", "pageSize"],
        segment: "ingredients",
      },
      {
        children: [
          {
            children: [auditLogsRoute],
            icon: Scale,
            label: "inventory.recipes.ingredients.label",
            query: ["organization", "page", "pageSize"],
            segment: "[recipeId]",
          },
        ],
        icon: SoupKitchen,
        label: "inventory.recipes.label",
        query: ["organization", "page", "pageSize"],
        segment: "recipes",
      },
      {
        icon: LocalCafe,
        label: "inventory.takeawayPackaging.label",
        query: ["organization"],
        segment: "takeaway-packaging",
      },
      {
        children: [
          {
            icon: MoveToInbox,
            label: "inventory.receipts.items.label",
            query: ["organization"],
            segment: "[receiptId]",
          },
        ],
        icon: MoveToInbox,
        label: "inventory.receipts.label",
        query: ["organization", "page", "pageSize"],
        segment: "receipts",
      },
      {
        children: [
          {
            icon: SwapHoriz,
            label: "inventory.transfers.items.label",
            query: ["organization"],
            segment: "[transferId]",
          },
        ],
        icon: SwapHoriz,
        label: "inventory.transfers.label",
        query: ["organization", "page", "pageSize"],
        segment: "transfers",
      },
      {
        children: [
          {
            icon: ManageSearch,
            label: "inventory.lotTrace.orders.label",
            query: ["organization", "page", "pageSize"],
            segment: "[lotId]",
          },
        ],
        icon: ManageSearch,
        label: "inventory.lotTrace.label",
        query: ["organization", "page", "pageSize"],
        segment: "lot-trace",
      },
      {
        icon: ReportProblem,
        label: "inventory.incidents.label",
        query: ["organization", "page", "pageSize"],
        segment: "incidents",
      },
      {
        children: [
          {
            icon: ShoppingCart,
            label: "inventory.purchaseOrders.items.label",
            query: ["organization"],
            segment: "[purchaseOrderId]",
          },
        ],
        icon: ShoppingCart,
        label: "inventory.purchaseOrders.label",
        query: ["organization", "page", "pageSize"],
        segment: "purchase-orders",
      },
      {
        icon: RequestQuote,
        label: "inventory.supplierBills.label",
        query: ["organization", "page", "pageSize"],
        segment: "supplier-bills",
      },
      {
        children: [
          {
            children: [auditLogsRoute],
            icon: LocalShipping,
            segment: "[supplierId]",
            to: null,
          },
        ],
        icon: LocalShipping,
        label: "inventory.suppliers.label",
        query: ["organization", "page", "pageSize"],
        segment: "suppliers",
      },
    ],
    icon: Inventory,
    label: "inventory.label",
    segment: "inventory",
    to: null,
  },
  {
    children: [
      {
        icon: Campaign,
        label: "bulletin.announcements.label",
        query: ["organization"],
        segment: "announcements",
      },
      {
        icon: SwapHoriz,
        label: "bulletin.handovers.label",
        query: ["organization"],
        segment: "handovers",
      },
      {
        icon: AutoStories,
        label: "bulletin.handbook.label",
        query: ["organization"],
        segment: "handbook",
      },
      {
        icon: EditNote,
        label: "bulletin.manage.label",
        query: ["organization", "page", "pageSize"],
        segment: "manage",
      },
    ],
    icon: Campaign,
    label: "bulletin.label",
    segment: "bulletin",
    to: null,
  },
  {
    icon: AutoStories,
    label: "bulletin.editor.label",
    segment: "handbook",
  },
  {
    icon: PlaylistAddCheck,
    label: "checklists.templates.brand.label",
    segment: "checklist-templates",
  },
  {
    icon: Gavel,
    label: "menus.diningRules.label",
    segment: "dining-rules",
  },
  {
    children: [
      {
        icon: Today,
        label: "checklists.today.label",
        query: ["organization"],
        segment: "today",
      },
      {
        icon: History,
        label: "checklists.history.label",
        query: ["organization", "page", "pageSize"],
        segment: "history",
      },
      {
        icon: ContentPaste,
        label: "checklists.templates.label",
        query: ["organization"],
        segment: "templates",
      },
    ],
    icon: PlaylistAddCheck,
    label: "checklists.label",
    segment: "checklists",
    to: null,
  },
  {
    children: [
      {
        icon: PointOfSale,
        query: ["organization", "page", "pageSize"],
        segment: "[cashDeviceId]",
      },
    ],
    icon: PointOfSale,
    label: "cashDevices.label",
    query: ["organization", "page", "pageSize"],
    segment: "cash-devices",
  },
  {
    icon: CoffeeMaker,
    label: "equipment.label",
    query: ["organization", "page", "pageSize"],
    segment: "equipment",
  },
  {
    children: [
      {
        children: [
          {
            children: [auditLogsRoute],
            icon: RequestQuote,
            segment: "[operatingCostId]",
            to: null,
          },
        ],
        icon: RequestQuote,
        label: "reports.operatingCosts.label",
        query: ["organization", "page", "pageSize"],
        segment: "operating-costs",
      },
      {
        icon: EmojiEvents,
        label: "reports.customerMilestones.label",
        query: ["organization"],
        segment: "customer-milestones",
      },
      {
        icon: CardGiftcard,
        label: "reports.customerRewards.label",
        query: ["organization"],
        segment: "customer-rewards",
      },
      {
        icon: Diversity3,
        label: "reports.referrals.label",
        query: ["organization"],
        segment: "referrals",
      },
      {
        icon: Handshake,
        label: "reports.partners.label",
        query: ["organization"],
        segment: "partners",
      },
    ],
    icon: Assessment,
    label: "reports.label",
    query: ["organization"],
    segment: "reports",
  },
  auditLogsRoute,
  {
    children: [
      {
        children: [
          {
            icon: Payments,
            label: "organizations.ecpayMerchants.label",
            segment: "ecpay-merchants",
          },
          {
            icon: DeliveryDining,
            label: "organizations.deliveryPlatforms.label",
            segment: "delivery-platforms",
          },
          {
            icon: TableRestaurant,
            label: "organizations.diningTables.label",
            segment: "dining-tables",
          },
          {
            icon: TableBar,
            label: "organizations.inStore.label",
            segment: "in-store",
          },
          {
            icon: Mail,
            label: "organizations.invitations.label",
            segment: "invitations",
          },
          {
            icon: LocationOn,
            label: "organizations.location.label",
            segment: "location",
          },
          {
            icon: People,
            label: "organizations.members.label",
            segment: "members",
          },
          {
            icon: Tune,
            label: "organizations.menuSettings.label",
            segment: "menu-settings",
          },
          {
            icon: Stars,
            label: "organizations.points.label",
            segment: "points",
          },
          {
            icon: Celebration,
            label: "organizations.opening.label",
            segment: "opening",
          },
          {
            icon: RateReview,
            label: "organizations.review.label",
            segment: "review",
          },
          {
            icon: EventBusy,
            label: "organizations.specialHours.label",
            segment: "special-hours",
          },
          {
            icon: TabletMac,
            label: "organizations.tablets.label",
            segment: "tablets",
          },
          {
            icon: AccountBalance,
            label: "organizations.taxRegistration.label",
            segment: "tax-registration",
          },
          {
            children: [{ icon: Group, segment: "[teamId]" }],
            icon: Groups,
            label: "organizations.teams.label",
            segment: "teams",
          },
        ],
        icon: ManageAccounts,
        segment: "[slug]",
        to: null,
      },
    ],
    icon: Business,
    label: "organizations.label",
    segment: "organizations",
  },
  {
    children: [
      {
        children: [auditLogsRoute],
        icon: ManageSearch,
        query: ["page", "pageSize"],
        segment: "[couponId]",
      },
    ],
    icon: ConfirmationNumber,
    label: "coupons.label",
    query: ["organization", "page", "pageSize"],
    segment: "coupons",
  },
  {
    children: [
      {
        children: [
          {
            icon: History,
            label: "audit.title",
            query: ["page", "pageSize"],
            segment: "audit-logs",
          },
        ],
        icon: ViewCarousel,
        segment: "[bannerId]",
        to: null,
      },
    ],
    icon: ViewCarousel,
    label: "banners.label",
    query: ["page", "pageSize"],
    segment: "banners",
  },
  {
    children: [
      {
        children: [
          {
            children: [
              auditLogsRoute,
              {
                children: [
                  auditLogsRoute,
                  {
                    icon: LunchDining,
                    label: "catalog.comboGroups.label",
                    segment: "combo-groups",
                  },
                ],
                icon: Fastfood,
                segment: "[catalogItemId]",
                to: null,
              },
            ],
            icon: ListAlt,
            segment: "[catalogSectionId]",
          },
        ],
        icon: Category,
        label: "catalog.sections.label",
        segment: "sections",
      },
      {
        children: [
          {
            children: [
              auditLogsRoute,
              {
                children: [auditLogsRoute],
                icon: Checklist,
                segment: "[catalogModifierId]",
                to: null,
              },
            ],
            icon: Checklist,
            segment: "[catalogModifierGroupId]",
          },
        ],
        icon: Tune,
        label: "catalog.modifierGroups.label",
        segment: "modifier-groups",
      },
    ],
    icon: LibraryBooks,
    label: "catalog.label",
    segment: "catalog",
    to: null,
  },
  {
    children: [
      {
        children: [
          {
            icon: History,
            label: "audit.title",
            query: ["page", "pageSize"],
            segment: "audit-logs",
          },
        ],
        icon: PhotoLibrary,
        segment: "[storePhotoId]",
        to: null,
      },
    ],
    icon: PhotoLibrary,
    label: "storePhotos.label",
    query: ["page", "pageSize"],
    segment: "store-photos",
  },
  {
    children: [{ icon: Devices, segment: "[userId]" }],
    icon: AdminPanelSettings,
    label: "admins.label",
    query: ["page", "pageSize"],
    segment: "admins",
  },
  {
    children: [
      {
        children: [
          {
            children: [auditLogsRoute],
            icon: Handshake,
            segment: "[partnerId]",
          },
        ],
        icon: Handshake,
        label: "partners.list.label",
        segment: "list",
      },
      {
        children: [
          {
            children: [auditLogsRoute],
            icon: Percent,
            segment: "[partnerCommissionPlanId]",
            to: null,
          },
        ],
        icon: Percent,
        label: "partners.plans.label",
        segment: "plans",
      },
      {
        icon: Payments,
        label: "partners.settlements.label",
        segment: "settlements",
      },
    ],
    icon: Handshake,
    label: "partners.label",
    segment: "partners",
    to: null,
  },
  {
    children: [
      {
        icon: Stars,
        label: "pointSettings.label",
        segment: "settings",
      },
      {
        children: [
          {
            icon: Storefront,
            label: "pointReports.detail.label",
            segment: "[organizationId]",
          },
        ],
        icon: AccountBalance,
        label: "pointReports.label",
        query: ["month"],
        segment: "reports",
      },
    ],
    icon: Stars,
    label: "organizations.points.label",
    segment: "points",
    to: null,
  },
  {
    children: [
      {
        children: [
          {
            children: [auditLogsRoute],
            icon: CardMembership,
            segment: "[prepaidPlanId]",
            to: null,
          },
        ],
        icon: CardMembership,
        label: "prepaid.plans.label",
        segment: "plans",
      },
      {
        icon: Assessment,
        label: "prepaid.reports.label",
        query: ["month"],
        segment: "reports",
      },
    ],
    icon: CardMembership,
    label: "prepaid.label",
    segment: "prepaid",
    to: null,
  },
  {
    children: [
      {
        children: [auditLogsRoute],
        icon: LocalOffer,
        segment: "[promotionId]",
        to: null,
      },
    ],
    icon: LocalOffer,
    label: "promotions.label",
    query: ["organization"],
    segment: "promotions",
  },
  {
    children: [
      {
        children: [auditLogsRoute],
        icon: Campaign,
        segment: "[emailCampaignId]",
        to: null,
      },
    ],
    icon: Campaign,
    label: "emailCampaigns.label",
    segment: "email-campaigns",
  },
  {
    icon: Rule,
    label: "payrollRuleSets.label",
    segment: "payroll-rule-sets",
  },
  {
    icon: RestoreFromTrash,
    label: "deletedRecords.label",
    query: ["organization", "page", "pageSize"],
    segment: "deleted-records",
  },
  {
    children: [
      {
        icon: CandlestickChart,
        label: "quant.market.label",
        query: ["symbol", "interval"],
        segment: "market",
      },
      {
        children: [
          {
            children: [
              {
                icon: EventNote,
                label: "quant.bots.detail.events",
                query: ["page", "pageSize"],
                segment: "events",
              },
              {
                icon: SwapVert,
                label: "quant.bots.detail.fills",
                query: ["page", "pageSize"],
                segment: "fills",
              },
              {
                icon: ReceiptLong,
                label: "quant.bots.detail.orders",
                query: ["page", "pageSize"],
                segment: "orders",
              },
            ],
            icon: SmartToy,
            segment: "[botId]",
          },
        ],
        icon: SmartToy,
        label: "quant.bots.label",
        query: ["page", "pageSize"],
        segment: "bots",
      },
      {
        icon: VpnKey,
        label: "quant.settings.label",
        segment: "settings",
      },
    ],
    icon: CandlestickChart,
    label: "quant.label",
    segment: "quant",
    to: null,
  },
  {
    children: [
      {
        children: [auditLogsRoute],
        icon: ConfirmationNumber,
        segment: "[reservationId]",
        to: null,
      },
    ],
    icon: EventSeat,
    label: "reservations.label",
    query: ["organization", "date"],
    segment: "reservations",
  },
  {
    icon: ViewInAr,
    label: "storeLayout.label",
    query: ["organization"],
    segment: "store-layout",
  },
  {
    icon: TabletMac,
    label: "organizations.tablets.label",
    segment: "tablets",
  },
  {
    children: [
      {
        icon: ViewKanban,
        label: "waitlist.board.label",
        query: ["organization"],
        segment: "board",
      },
      {
        children: [
          {
            children: [auditLogsRoute],
            icon: ConfirmationNumber,
            segment: "[ticketId]",
            to: null,
          },
        ],
        icon: ListAlt,
        label: "waitlist.list.label",
        query: ["organization", "page", "pageSize"],
        segment: "list",
      },
    ],
    icon: HourglassTop,
    label: "waitlist.label",
    segment: "waitlist",
    to: null,
  },
  {
    children: [
      {
        icon: ConfirmationNumber,
        label: "auth.coupons.label",
        segment: "coupons",
      },
      {
        icon: HelpOutlined,
        label: "auth.forgotPassword.label",
        segment: "forgot-password",
      },
      {
        icon: Block,
        label: "auth.noAccess.label",
        query: ["redirectTo"],
        segment: "no-access",
      },
      {
        icon: ReceiptLong,
        label: "auth.orders.label",
        query: ["page", "pageSize"],
        segment: "orders",
      },
      {
        children: [
          {
            icon: History,
            label: "auth.points.transactions.label",
            query: ["page", "pageSize"],
            segment: "transactions",
          },
        ],
        icon: Stars,
        label: "auth.points.label",
        segment: "points",
        to: "/auth/points/transactions",
      },
      {
        icon: LockReset,
        label: "auth.resetPassword.label",
        segment: "reset-password",
      },
      {
        icon: Settings,
        label: "auth.settings.label",
        segment: "settings",
      },
      {
        icon: Login,
        label: "auth.signIn.label",
        query: ["redirectTo"],
        segment: "sign-in",
      },
      {
        icon: PersonAdd,
        label: "auth.signUp.label",
        segment: "sign-up",
      },
      {
        icon: Security,
        label: "auth.twoFactor.label",
        segment: "two-factor",
      },
      {
        icon: Email,
        label: "auth.verifyEmail.label",
        segment: "verify-email",
      },
    ],
    icon: AccountCircle,
    label: "auth.label",
    segment: "auth",
    to: null,
  },
  {
    icon: SportsEsports,
    label: "auth.game.label",
    segment: "game",
  },
  {
    children: [
      {
        icon: Gavel,
        label: "company.legal.terms.label",
        query: ["back", "redirectTo"],
        segment: "terms",
      },
      {
        icon: Policy,
        label: "company.legal.privacy.label",
        query: ["back", "redirectTo"],
        segment: "privacy",
      },
    ],
    icon: Apartment,
    label: "company.label",
    segment: "company",
    to: null,
  },
];

const findRoute = (path: string) => {
  let children: Route["children"] = routes;
  let matched: (Route & { param?: string }) | undefined;

  for (const segment of path.split("/").filter(Boolean)) {
    if (!children) return;

    const meta: Route | undefined =
      children.find((page) => page.segment === segment) ??
      children.find((page) => page.segment.startsWith("["));
    if (!meta) return;

    matched = {
      ...meta,
      ...(meta.segment.startsWith("[") && {
        param: meta.segment.slice(1, -1),
      }),
    };
    children = meta.children;
  }

  return matched;
};

const useDynamicLabels = (): Partial<Record<string, string>> => {
  const locale = useLocale();
  const tCommon = useTranslations("common");

  const {
    botId,
    cashDeviceId,
    catalogItemId,
    catalogModifierGroupId,
    catalogModifierId,
    catalogSectionId,
    couponId,
    ingredientId,
    menuItemId,
    modifierId,
    orderId,
    emailCampaignId,
    partnerCommissionPlanId,
    partnerId,
    prepaidPlanId,
    promotionId,
    sectionId,
    slug,
    supplierId,
    teamId,
    ticketId,
    userId,
  } = useParams<RouteParams>();

  const organizationQuery = useSearchParams().get("organization");

  const { data: userEmail = "" } = useSWR(
    userId ? `admin-user-${userId}` : null,
    async () => {
      const { data, error } = await authClient.admin.getUser({
        query: { id: userId },
      });
      if (error) throw toFetchError(error);

      return data.email;
    },
  );

  const decodedSlug = decodeURIComponent(slug);
  const { data: organizationData } = useSWR(
    slug ? ["organization", slug] : null,
    async () => {
      const { data, error } = await authClient.organization.getFullOrganization(
        { query: { organizationSlug: decodedSlug } },
      );
      if (error) throw toFetchError(error);

      return data;
    },
  );
  const organizationSlugName = organizationData
    ? getOrganizationLabel(tCommon, organizationData)
    : "";
  const teamName =
    organizationData?.teams.find(({ id }) => id === teamId)?.name || "";

  const { data: sectionName = "" } = useSWR(
    sectionId && organizationQuery
      ? [`/api/organizations/${organizationQuery}/catalog/sections`, sectionId]
      : null,
    async ([url, id]) => {
      try {
        const { data } = await fetcher<StoreCatalogSectionListResponse>(url);

        return localize(
          data.find((section) => section.id === id)?.name,
          locale,
        );
      } catch {
        return "";
      }
    },
  );

  const { data: menuItemName = "" } = useSWR(
    menuItemId ? `/api/menu-items/${menuItemId}` : null,
    async (url) => {
      try {
        const { name } = await fetcher<MenuItem>(url);

        return localize(name, locale);
      } catch {
        return "";
      }
    },
  );

  const { data: catalogSectionName = "" } = useSWR(
    catalogSectionId ? `/api/catalog/sections/${catalogSectionId}` : null,
    async (url) => {
      try {
        const { name } = await fetcher<CatalogSection>(url);

        return localize(name, locale);
      } catch {
        return "";
      }
    },
  );

  const { data: catalogItemName = "" } = useSWR(
    catalogItemId ? `/api/catalog/items/${catalogItemId}` : null,
    async (url) => {
      try {
        const { name } = await fetcher<CatalogItem>(url);

        return localize(name, locale);
      } catch {
        return "";
      }
    },
  );

  const { data: catalogModifierGroupName = "" } = useSWR(
    catalogModifierGroupId
      ? `/api/catalog/modifier-groups/${catalogModifierGroupId}`
      : null,
    async (url) => {
      try {
        const { displayName } = await fetcher<CatalogModifierGroup>(url);

        return localize(displayName, locale);
      } catch {
        return "";
      }
    },
  );

  const { data: catalogModifierName = "" } = useSWR(
    catalogModifierId ? `/api/catalog/modifiers/${catalogModifierId}` : null,
    async (url) => {
      try {
        const { displayName } = await fetcher<CatalogModifier>(url);

        return localize(displayName, locale);
      } catch {
        return "";
      }
    },
  );

  const { data: ingredientName = "" } = useSWR(
    ingredientId ? `/api/ingredients/${ingredientId}` : null,
    async (url) => {
      try {
        const { name } = await fetcher<Ingredient>(url);

        return localize(name, locale);
      } catch {
        return "";
      }
    },
  );

  const { data: supplierName = "" } = useSWR(
    supplierId ? `/api/suppliers/${supplierId}` : null,
    async (url) => {
      try {
        const { name } = await fetcher<Supplier>(url);

        return name;
      } catch {
        return "";
      }
    },
  );

  // 與機器人詳情頁共用同一個 key，快取內容必須是完整的機器人，不能只存名稱
  const { data: bot } = useSWR<QuantBot>(
    botId ? `/api/quant/bots/${botId}` : null,
    fetcher,
  );
  const botName = bot?.name ?? "";

  const { data: couponCode = "" } = useSWR(
    couponId ? `/api/coupons/${couponId}` : null,
    async (url) => {
      try {
        const { code } = await fetcher<Coupon>(url);

        return code;
      } catch {
        return "";
      }
    },
  );

  const { data: partnerName = "" } = useSWR(
    // 合作碼頁以 /api/partners/:partnerId 為 key 存整個合作對象，這裡只存名稱，不能共用 key
    partnerId ? ["/api/partners", partnerId] : null,
    async ([url, id]) => {
      try {
        const { name } = await fetcher<Partner>(`${url}/${id}`);

        return name;
      } catch {
        return "";
      }
    },
  );

  const { data: partnerCommissionPlanName = "" } = useSWR(
    partnerCommissionPlanId
      ? ["/api/partner-commission-plans", partnerCommissionPlanId]
      : null,
    async ([url, id]) => {
      try {
        const plans = await fetcher<PartnerCommissionPlan[]>(url);

        return plans.find((plan) => plan.id === id)?.name ?? "";
      } catch {
        return "";
      }
    },
  );

  const { data: prepaidPlanName = "" } = useSWR(
    prepaidPlanId ? `/api/prepaid-plans/${prepaidPlanId}` : null,
    async (url) => {
      try {
        const { name } = await fetcher<PrepaidPlan>(url);

        return localize(name, locale);
      } catch {
        return "";
      }
    },
  );

  const { data: promotionName = "" } = useSWR(
    promotionId ? `/api/promotions/${promotionId}` : null,
    async (url) => {
      try {
        const { name } = await fetcher<Promotion>(url);

        return localize(name, locale);
      } catch {
        return "";
      }
    },
  );

  const { data: emailCampaignSubject = "" } = useSWR(
    emailCampaignId ? ["email-campaign-subject", emailCampaignId] : null,
    async ([, id]) => {
      try {
        const { data } =
          await fetcher<EmailCampaignListResponse>(EMAIL_CAMPAIGNS_PATH);

        return localize(
          data.find((campaign) => campaign.id === id)?.subject,
          locale,
        );
      } catch {
        return "";
      }
    },
  );

  const { data: orderNumber = "" } = useSWR(
    orderId && organizationQuery
      ? `/api/organizations/${organizationQuery}/orders/${orderId}`
      : null,
    async (url) => {
      try {
        const { orderNumber } = await fetcher<AdminOrderResponse>(url);

        return orderNumber;
      } catch {
        return "";
      }
    },
  );

  const { data: ticketNumber = "" } = useSWR(
    ticketId && organizationQuery
      ? `/api/organizations/${organizationQuery}/waitlist/tickets/${ticketId}`
      : null,
    async (url) => {
      try {
        const { ticketNumber } =
          await fetcher<WaitlistTicketDetailResponse>(url);

        return ticketNumber;
      } catch {
        return "";
      }
    },
  );

  const { data: cashDeviceName = "" } = useSWR(
    cashDeviceId && organizationQuery
      ? `/api/organizations/${organizationQuery}/cash-devices/${cashDeviceId}`
      : null,
    async (url) => {
      try {
        const { name } = await fetcher<CashDevice>(url);

        return name;
      } catch {
        return "";
      }
    },
  );

  const { data: modifierName = "" } = useSWR(
    modifierId && organizationQuery
      ? [
          `/api/organizations/${organizationQuery}/catalog/modifiers`,
          modifierId,
        ]
      : null,
    async ([url, id]) => {
      try {
        const { data } = await fetcher<StoreCatalogModifierListResponse>(url);

        return localize(
          data.find((modifier) => modifier.id === id)?.displayName,
          locale,
        );
      } catch {
        return "";
      }
    },
  );

  return {
    botId: botName,
    cashDeviceId: cashDeviceName,
    catalogItemId: catalogItemName,
    catalogModifierGroupId: catalogModifierGroupName,
    catalogModifierId: catalogModifierName,
    catalogSectionId: catalogSectionName,
    couponId: couponCode,
    ingredientId: ingredientName,
    menuItemId: menuItemName,
    modifierId: modifierName,
    orderId: orderNumber,
    partnerCommissionPlanId: partnerCommissionPlanName,
    partnerId: partnerName,
    prepaidPlanId: prepaidPlanName,
    emailCampaignId: emailCampaignSubject,
    promotionId: promotionName,
    sectionId: sectionName,
    slug: organizationSlugName,
    supplierId: supplierName,
    teamId: teamName,
    ticketId: ticketNumber,
    userId: userEmail,
  };
};

export const useRoutes = () => {
  const t = useTranslations();
  const searchParams = useSearchParams();

  const labels = useDynamicLabels();

  const pathname = usePathname();
  const organizationSlug = useSelectedOrganizationSlug() || null;

  const values: Record<RouteQuery, string | null> = {
    back: pathname,
    date: attendanceCalendarDate(),
    interval: resolveQuantInterval(searchParams.get("interval")),
    month: searchParams.get("month"),
    organization: organizationSlug,
    page: DEFAULT_PAGINATION_QUERY.page,
    pageSize: DEFAULT_PAGINATION_QUERY.pageSize,
    range: resolveDashboardRange(searchParams.get("range") || undefined),
    redirectTo:
      searchParams.get("redirectTo") ||
      getHref(pathname, Object.fromEntries(searchParams)),
    symbol: resolveQuantSymbol(searchParams.get("symbol")),
    view: DEFAULT_ATTENDANCE_SCHEDULE_VIEW,
  };

  const buildHref = (href: string, query = findRoute(href)?.query) => {
    if (!query) return href;

    return getHref(
      href,
      Object.fromEntries(query.map((key) => [key, values[key]])),
    );
  };

  return (path: string): NavItem => {
    const { icon, label, param, query, to } = findRoute(path) ?? {};
    const target = to === null ? undefined : (to ?? path);

    return {
      icon,
      label:
        (param && labels[param]) ??
        (label && t(label)) ??
        path.split("/").at(-1),
      path,
      to: target && buildHref(target, target === path ? query : undefined),
    };
  };
};

export const useRouteSegments = () => {
  const navItem = useRoutes();

  const pathname = usePathname();
  const pathnames = pathname.split("/").filter(Boolean);

  const paths = pathnames.map(
    (_, index) => `/${pathnames.slice(0, index + 1).join("/")}`,
  );

  const attendanceGroup = ATTENDANCE_NAV_GROUPS.find(({ children }) =>
    children.some(({ path }) => path === getAttendanceNavPath(pathname)),
  );

  const [root, , ...rest] = paths;
  const segments = attendanceGroup
    ? new Set([root, attendanceGroup.path, ...rest])
    : paths;

  return Array.from(segments, navItem);
};
