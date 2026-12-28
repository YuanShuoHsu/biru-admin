"use client";

import { useTranslations } from "next-intl";

import RouteTabs from "@/components/RouteTabs";

import {
  useSelectedMemberRole,
  useSelectedOrganizationSlug,
} from "@/hooks/organizations";
import { useAttendanceNavGroups } from "@/hooks/useAttendanceNavGroups";
import { useAttendanceReviewCounts } from "@/hooks/useAttendanceReviewCounts";

import { usePathname } from "@/i18n/navigation";

import { isPathWithin } from "@/utils/href";

const AttendanceTabs = () => {
  const tAttendance = useTranslations("attendance");

  const memberRole = useSelectedMemberRole();
  const pathname = usePathname();
  const organizationSlug = useSelectedOrganizationSlug();
  const reviewCounts = useAttendanceReviewCounts(organizationSlug);

  const active = useAttendanceNavGroups(organizationSlug, memberRole).find(
    ({ children }) => children.some((path) => isPathWithin(pathname, path)),
  );

  const tabs = memberRole
    ? (active?.children ?? []).map((path) => ({
        badge: reviewCounts[path],
        path,
      }))
    : [];

  return (
    (memberRole === undefined || tabs.length > 1) && (
      <RouteTabs
        ariaLabel={tAttendance("label")}
        key={active?.path}
        tabs={tabs}
      />
    )
  );
};

export default AttendanceTabs;
