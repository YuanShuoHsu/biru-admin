"use client";

import useSWR from "swr";

import {
  ATTENDANCE_MINE_PATH,
  ATTENDANCE_NAV_GROUPS,
} from "@/constants/attendance";

import type { AttendanceContext } from "@/types/attendance";

import { attendancePath } from "@/utils/attendance";
import { fetcher } from "@/utils/fetcher";
import { hasRolePermission } from "@/utils/organizations";

export const useAttendanceNavGroups = (
  organizationSlug: string,
  memberRole: Parameters<typeof hasRolePermission>[0],
) => {
  const { data } = useSWR(
    organizationSlug
      ? attendancePath(organizationSlug, "org", "context")
      : null,
    (key: string) => fetcher<AttendanceContext>(key),
  );

  const isNotEmployee = data?.employee === null;

  return ATTENDANCE_NAV_GROUPS.filter(
    ({ path }) => !(isNotEmployee && path === ATTENDANCE_MINE_PATH),
  )
    .map(({ children, path }) => ({
      children: children
        .filter(
          ({ permission }) =>
            !permission || hasRolePermission(memberRole, permission),
        )
        .map(({ path }) => path),
      path,
    }))
    .filter(({ children }) => children.length);
};
