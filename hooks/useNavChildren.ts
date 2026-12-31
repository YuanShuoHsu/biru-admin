"use client";

import {
  useActiveMemberRole,
  useDefaultOrganizationSlug,
} from "@/hooks/organizations";
import { useAttendanceNavGroups } from "@/hooks/useAttendanceNavGroups";
import {
  sumReviewCountBadges,
  useAttendanceReviewCounts,
} from "@/hooks/useAttendanceReviewCounts";
import { useAuthNavItems, useStorefrontNavItem } from "@/hooks/useAuth";
import { useAwaitingTransferCount } from "@/hooks/useAwaitingTransferCount";
import { useRoutes } from "@/hooks/useRoutes";
import { useSession } from "@/hooks/useSession";

import type { NavItem } from "@/types/navItem";

import { useAccountNavItems } from "@/utils/account";
import { hasRolePermission } from "@/utils/organizations";

export const useNavChildren = (): Record<string, NavItem[]> => {
  const session = useSession();

  const memberRole = useActiveMemberRole();

  const navItem = useRoutes();
  const storefrontNavItem = useStorefrontNavItem();

  const accountChildren = useAccountNavItems();
  const authChildren = useAuthNavItems();
  const { data: defaultOrganizationSlug = "" } = useDefaultOrganizationSlug();
  const reviewCounts = useAttendanceReviewCounts(defaultOrganizationSlug);

  const canReadTransactions = hasRolePermission(memberRole, {
    inventoryTransaction: ["read"],
  });
  const awaitingTransferCount = useAwaitingTransferCount(
    canReadTransactions ? defaultOrganizationSlug : "",
  );

  const attendanceGroups = useAttendanceNavGroups(
    defaultOrganizationSlug,
    memberRole,
  );

  const attendancePage = (path: string) => ({
    ...navItem(path),
    badge: reviewCounts[path],
  });

  return {
    "/attendance":
      attendanceGroups.length === 1
        ? attendanceGroups[0].children.map(attendancePage)
        : attendanceGroups.map(({ children, path }) => {
            if (children.length === 1) return attendancePage(children[0]);

            const { icon, label } = navItem(path);

            return {
              badge: sumReviewCountBadges(
                children.map((child) => reviewCounts[child]),
              ),
              children: children.map(attendancePage),
              icon,
              label,
            };
          }),
    "/auth": session ? accountChildren : authChildren,
    "/bulletin": [
      navItem("/bulletin/announcements"),
      navItem("/bulletin/handovers"),
      navItem("/bulletin/handbook"),
      ...(hasRolePermission(memberRole, { announcement: ["read"] })
        ? [navItem("/bulletin/manage")]
        : []),
    ],
    "/catalog": [
      navItem("/catalog/sections"),
      navItem("/catalog/modifier-groups"),
    ],
    "/checklists": [
      navItem("/checklists/today"),
      navItem("/checklists/history"),
      ...(hasRolePermission(memberRole, { organization: ["update"] })
        ? [navItem("/checklists/templates")]
        : []),
    ],
    "/company": [
      storefrontNavItem("/company/terms"),
      storefrontNavItem("/company/privacy"),
    ],
    "/dashboard": [navItem("/dashboard/today"), navItem("/dashboard/stats")],
    "/inventory": [
      ...(hasRolePermission(memberRole, { inventory: ["read"] })
        ? [
            navItem("/inventory/ingredients"),
            navItem("/inventory/recipes"),
            navItem("/inventory/takeaway-packaging"),
          ]
        : []),
      ...(canReadTransactions
        ? [
            navItem("/inventory/receipts"),
            {
              ...navItem("/inventory/transfers"),
              badge: awaitingTransferCount,
            },
          ]
        : []),
      ...(hasRolePermission(memberRole, { inventory: ["read"] })
        ? [navItem("/inventory/lot-trace"), navItem("/inventory/incidents")]
        : []),
      ...(hasRolePermission(memberRole, { purchasing: ["read"] })
        ? [
            navItem("/inventory/purchase-orders"),
            navItem("/inventory/supplier-bills"),
            navItem("/inventory/suppliers"),
          ]
        : []),
    ],
    "/menus": [
      navItem("/menus/listings"),
      navItem("/menus/sections"),
      navItem("/menus/modifiers"),
    ],
    "/orders": [navItem("/orders/board"), navItem("/orders/list")],
    "/partners": [
      navItem("/partners/list"),
      navItem("/partners/plans"),
      navItem("/partners/settlements"),
    ],
    "/points": [navItem("/points/settings"), navItem("/points/reports")],
    "/prepaid": [
      navItem("/prepaid/plans"),
      navItem("/prepaid/purchases"),
      navItem("/prepaid/reports"),
    ],
    "/waitlist": [navItem("/waitlist/board"), navItem("/waitlist/list")],
  };
};
