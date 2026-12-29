"use client";

import useSWR from "swr";

import { ATTENDANCE_PENDING_PATH } from "@/constants/attendance";

import type { AttendanceReviewCounts } from "@/types/attendance";
import type { NavBadge } from "@/types/navItem";

import { attendancePath } from "@/utils/attendance";
import { fetcher } from "@/utils/fetcher";

const REFRESH_INTERVAL_MS = 60_000;

// 紅點只算等主管決定的事；證件、健檢和訓練到期只列在待處理頁
const DECISION_COUNTS = [
  "requests",
  "parentalReturns",
  "extraWork",
  "holidaySubstitutes",
] as const satisfies (keyof AttendanceReviewCounts)[];

export const attendanceReviewCountsKey = (organizationSlug: string) =>
  attendancePath(organizationSlug, "org", "review-counts");

export const sumReviewCountBadges = (
  badges: (NavBadge | undefined)[],
): NavBadge =>
  badges.includes("error")
    ? "error"
    : badges.reduce<number>(
        (sum, badge) => sum + (typeof badge === "number" ? badge : 0),
        0,
      );

export const useAttendanceReviewCounts = (
  organizationSlug: string,
): Record<string, NavBadge> => {
  const { data, error } = useSWR(
    organizationSlug ? attendanceReviewCountsKey(organizationSlug) : null,
    (key: string) => fetcher<AttendanceReviewCounts>(key),
    { refreshInterval: REFRESH_INTERVAL_MS },
  );

  return {
    [ATTENDANCE_PENDING_PATH]:
      error && !data
        ? "error"
        : DECISION_COUNTS.reduce((sum, key) => sum + (data?.[key] ?? 0), 0),
  };
};
