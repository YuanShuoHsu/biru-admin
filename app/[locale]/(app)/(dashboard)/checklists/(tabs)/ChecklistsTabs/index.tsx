"use client";

import { useTranslations } from "next-intl";

import RouteTabs from "@/components/RouteTabs";

import { useSelectedMemberRole } from "@/hooks/organizations";

import { hasRolePermission } from "@/utils/organizations";

const ChecklistsTabs = () => {
  const tChecklists = useTranslations("checklists");

  const memberRole = useSelectedMemberRole();

  return (
    <RouteTabs
      ariaLabel={tChecklists("label")}
      tabs={[
        { path: "/checklists/today" },
        { path: "/checklists/history" },
        ...(hasRolePermission(memberRole, { organization: ["update"] })
          ? [{ path: "/checklists/templates" }]
          : []),
      ]}
    />
  );
};

export default ChecklistsTabs;
