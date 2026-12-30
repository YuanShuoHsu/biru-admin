"use client";

import { useTranslations } from "next-intl";

import RouteTabs from "@/components/RouteTabs";

import { useSelectedMemberRole } from "@/hooks/organizations";

import { hasRolePermission } from "@/utils/organizations";

const BulletinTabs = () => {
  const tBulletin = useTranslations("bulletin");

  const memberRole = useSelectedMemberRole();

  return (
    <RouteTabs
      ariaLabel={tBulletin("label")}
      tabs={[
        { path: "/bulletin/announcements" },
        { path: "/bulletin/handovers" },
        { path: "/bulletin/handbook" },
        ...(hasRolePermission(memberRole, { announcement: ["read"] })
          ? [{ path: "/bulletin/manage" }]
          : []),
      ]}
    />
  );
};

export default BulletinTabs;
