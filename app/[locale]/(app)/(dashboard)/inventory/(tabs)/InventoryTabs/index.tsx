"use client";

import { useTranslations } from "next-intl";

import RouteTabs from "@/components/RouteTabs";

import { useSelectedMemberRole } from "@/hooks/organizations";

import { hasRolePermission } from "@/utils/organizations";

const InventoryTabs = () => {
  const tInventory = useTranslations("inventory");

  const memberRole = useSelectedMemberRole();

  const tabs = [
    ...(hasRolePermission(memberRole, { inventory: ["read"] })
      ? [
          { path: "/inventory/ingredients" },
          { path: "/inventory/recipes" },
          { path: "/inventory/takeaway-packaging" },
        ]
      : []),
    ...(hasRolePermission(memberRole, { inventoryTransaction: ["read"] })
      ? [{ path: "/inventory/receipts" }]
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
