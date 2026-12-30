"use client";

import { useTranslations } from "next-intl";

import RouteTabs from "@/components/RouteTabs";

import {
  useSelectedMemberRole,
  useSelectedOrganizationSlug,
} from "@/hooks/organizations";
import { useAwaitingTransferCount } from "@/hooks/useAwaitingTransferCount";

import { hasRolePermission } from "@/utils/organizations";

const InventoryTabs = () => {
  const tInventory = useTranslations("inventory");

  const memberRole = useSelectedMemberRole();
  const organizationSlug = useSelectedOrganizationSlug();

  const canReadTransactions = hasRolePermission(memberRole, {
    inventoryTransaction: ["read"],
  });
  const awaitingTransferCount = useAwaitingTransferCount(
    canReadTransactions ? organizationSlug : "",
  );

  const tabs = [
    ...(hasRolePermission(memberRole, { inventory: ["read"] })
      ? [
          { path: "/inventory/ingredients" },
          { path: "/inventory/recipes" },
          { path: "/inventory/takeaway-packaging" },
        ]
      : []),
    ...(canReadTransactions
      ? [
          { path: "/inventory/receipts" },
          { badge: awaitingTransferCount, path: "/inventory/transfers" },
        ]
      : []),
    ...(hasRolePermission(memberRole, { inventory: ["read"] })
      ? [{ path: "/inventory/lot-trace" }, { path: "/inventory/incidents" }]
      : []),
    ...(hasRolePermission(memberRole, { purchasing: ["read"] })
      ? [
          { path: "/inventory/purchase-orders" },
          { path: "/inventory/supplier-bills" },
          { path: "/inventory/suppliers" },
        ]
      : []),
  ];

  return (
    (memberRole === undefined || tabs.length > 0) && (
      <RouteTabs ariaLabel={tInventory("label")} tabs={tabs} />
    )
  );
};

export default InventoryTabs;
