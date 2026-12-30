import { MAX_PAGE_SIZE } from "@/constants/pagination";

import type { AttendanceEmployee } from "@/types/attendance";

import {
  attendancePath,
  getAttendanceLeaveBalances,
  getAttendanceLeaveCases,
  getAttendanceMembers,
  getAttendanceParentalChildren,
  getPayrollTerms,
} from "@/utils/attendance";
import { fetcher } from "@/utils/fetcher";

export interface EmployeeScope {
  canManageChildren: boolean;
  canManageTerms: boolean;
  canReadLeave: boolean;
}

export const getEmployeeProfile = async (
  organizationSlug: string,
  employeeId: string,
  { canManageChildren, canManageTerms, canReadLeave }: EmployeeScope,
  init?: RequestInit,
) => {
  const employee = await fetcher<AttendanceEmployee>(
    attendancePath(organizationSlug, "org", `employees/${employeeId}`),
    init,
  );

  const query = {
    filterField: "employeeEmail",
    filterOperator: "equals",
    filterValue: employee.email,
    pageSize: MAX_PAGE_SIZE,
  } as const;

  const [
    { members },
    { balances },
    { leaveCases },
    { parentalChildren },
    terms,
  ] = await Promise.all([
    getAttendanceMembers(
      organizationSlug,
      { ...query, filterField: "email" },
      init,
    ),
    canReadLeave
      ? getAttendanceLeaveBalances(organizationSlug, "org", query, init)
      : { balances: [] },
    canReadLeave
      ? getAttendanceLeaveCases(organizationSlug, "org", query, init)
      : { leaveCases: [] },
    canManageChildren
      ? getAttendanceParentalChildren(organizationSlug, "org", query, init)
      : { parentalChildren: [] },
    canManageTerms ? getPayrollTerms(organizationSlug, init) : [],
  ]);

  return {
    balances,
    employee,
    leaveCases,
    // 已移出組織的人不在成員清單裡
    member: members.find(({ userId }) => userId === employee.userId),
    parentalChildren,
    terms,
  };
};

export type EmployeeProfile = Awaited<ReturnType<typeof getEmployeeProfile>>;
