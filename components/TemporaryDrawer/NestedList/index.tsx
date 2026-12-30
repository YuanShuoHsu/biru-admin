// https://mui.com/material-ui/react-list/#NestedList.tsx
// https://mui.com/material-ui/react-list/#PinnedSubheaderList.tsx
// https://mui.com/material-ui/react-breadcrumbs/#RouterBreadcrumbs.tsx

"use client";

import { useTranslations } from "next-intl";
import { Fragment } from "react";

import DividerSlot from "./DividerSlot";
import SelectedListItem from "./SelectedListItem";

import {
  useActiveMemberRole,
  useCanRestoreDeletedRecords,
  useDefaultOrganizationSlug,
} from "@/hooks/organizations";
import { sumReviewCountBadges } from "@/hooks/useAttendanceReviewCounts";
import { useNavChildren } from "@/hooks/useNavChildren";
import { useRoutes } from "@/hooks/useRoutes";
import { useSession } from "@/hooks/useSession";

import { List, ListSubheader, Toolbar } from "@mui/material";

import type { NavGroup } from "@/types/navItem";

import { hasRolePermission } from "@/utils/organizations";

const useNavGroups = (): NavGroup[] => {
  const session = useSession();

  const { data: defaultOrganizationSlug = "" } = useDefaultOrganizationSlug();
  const memberRole = useActiveMemberRole();
  const canRestoreDeletedRecords = useCanRestoreDeletedRecords();

  const navChildren = useNavChildren();
  const navItem = useRoutes();

  const tAppBar = useTranslations("appBar");

  const isAdmin = session?.user?.role === "admin";
  const canAccessAdmin = isAdmin || !!defaultOrganizationSlug;

  const inventoryChildren = navChildren["/inventory"];
  const attendanceChildren = navChildren["/attendance"];

  return [
    ...(canAccessAdmin ? [{ items: [navItem("/dashboard")] }] : []),
    ...(defaultOrganizationSlug
      ? [
          {
            items: [
              ...(attendanceChildren.length
                ? [
                    {
                      ...navItem("/attendance"),
                      badge: sumReviewCountBadges(
                        attendanceChildren.map(({ badge }) => badge),
                      ),
                      children: attendanceChildren,
                    },
                  ]
                : []),
              { ...navItem("/orders"), children: navChildren["/orders"] },
              ...(hasRolePermission(memberRole, { reservation: ["read"] })
                ? [navItem("/reservations")]
                : []),
              { ...navItem("/waitlist"), children: navChildren["/waitlist"] },
              { ...navItem("/menus"), children: navChildren["/menus"] },
              ...(inventoryChildren.length
                ? [
                    {
                      ...navItem("/inventory"),
                      badge: sumReviewCountBadges(
                        inventoryChildren.map(({ badge }) => badge),
                      ),
                      children: inventoryChildren,
                    },
                  ]
                : []),
              { ...navItem("/bulletin"), children: navChildren["/bulletin"] },
              {
                ...navItem("/checklists"),
                children: navChildren["/checklists"],
              },
              ...(hasRolePermission(memberRole, { cashDevice: ["read"] })
                ? [navItem("/cash-devices")]
                : []),
              ...(hasRolePermission(memberRole, { equipment: ["read"] })
                ? [navItem("/equipment")]
                : []),
              ...(isAdmin ||
              hasRolePermission(memberRole, { revenue: ["read"] }) ||
              hasRolePermission(memberRole, {
                inventoryTransaction: ["read"],
              }) ||
              hasRolePermission(memberRole, { payslip: ["read"] }) ||
              hasRolePermission(memberRole, { operatingCost: ["read"] })
                ? [navItem("/reports")]
                : []),
              ...(isAdmin ? [navItem("/store-layout")] : []),
            ],
            label: tAppBar("navGroup.store"),
          },
        ]
      : []),
    ...(canAccessAdmin
      ? [
          {
            items: [
              navItem("/coupons"),
              navItem("/promotions"),
              navItem("/organizations"),
              ...(isAdmin ||
              hasRolePermission(memberRole, { auditLog: ["read"] })
                ? [navItem("/audit-logs")]
                : []),
              ...(!isAdmin && canRestoreDeletedRecords
                ? [navItem("/deleted-records")]
                : []),
            ],
            label: tAppBar("navGroup.management"),
          },
        ]
      : []),
    ...(isAdmin
      ? [
          {
            items: [
              navItem("/banners"),
              { ...navItem("/catalog"), children: navChildren["/catalog"] },
              navItem("/store-photos"),
              navItem("/handbook"),
              navItem("/checklist-templates"),
              navItem("/dining-rules"),
              navItem("/email-campaigns"),
              navItem("/admins"),
              { ...navItem("/partners"), children: navChildren["/partners"] },
              { ...navItem("/points"), children: navChildren["/points"] },
              { ...navItem("/prepaid"), children: navChildren["/prepaid"] },
              navItem("/payroll-rule-sets"),
              navItem("/deleted-records"),
              ...(process.env.NEXT_PUBLIC_QUANT_URL
                ? [{ ...navItem("/quant"), children: navChildren["/quant"] }]
                : []),
            ],
            label: tAppBar("navGroup.platform"),
          },
        ]
      : []),
    {
      items: [
        { ...navItem("/auth"), children: navChildren["/auth"] },
        { ...navItem("/company"), children: navChildren["/company"] },
      ],
      label: tAppBar("navGroup.more"),
    },
  ];
};

const NestedList = () => {
  const navGroups = useNavGroups();

  const tAppBar = useTranslations("appBar");

  return (
    <nav aria-label={tAppBar("navigation")}>
      <List
        subheader={
          <ListSubheader component="div" disableSticky>
            <Toolbar />
          </ListSubheader>
        }
      >
        {navGroups.map(({ items, label }, groupIndex) => (
          <Fragment key={label || items[0]?.path || groupIndex}>
            {groupIndex > 0 && <DividerSlot level={0} />}
            <li>
              <List disablePadding>
                {label && (
                  <ListSubheader color="primary">{label}</ListSubheader>
                )}
                {items.map((item, index) => (
                  <SelectedListItem item={item} key={item.path || index} />
                ))}
              </List>
            </li>
          </Fragment>
        ))}
      </List>
    </nav>
  );
};

export default NestedList;
