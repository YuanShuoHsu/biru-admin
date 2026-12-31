import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";

import { MAX_PAGE_SIZE } from "@/constants/pagination";
import { STORE_TIMEZONE } from "@/constants/timezone";

import type { StaffMealReportResponse } from "@/types/reports";

import {
  getAttendanceEmployees,
  getPayrollStatements,
} from "@/utils/attendance";
import { fetcher } from "@/utils/fetcher";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

// 含所有離職過的人，會一直變多；少讀一頁就會有人漏發薪水
const getAllEmployees = async (
  organizationSlug: string,
  init?: RequestInit,
) => {
  const fetchPage = (page: number) =>
    getAttendanceEmployees(
      organizationSlug,
      { page, pageSize: MAX_PAGE_SIZE, sortBy: "name", sortDirection: "asc" },
      init,
    );
  const { employees, total } = await fetchPage(1);
  const rest = await Promise.all(
    Array.from(
      { length: Math.max(Math.ceil(total / MAX_PAGE_SIZE) - 1, 0) },
      (_, index) => fetchPage(index + 2),
    ),
  );

  return [employees, ...rest.map((page) => page.employees)].flat();
};

export const getMonthlyPayroll = async (
  organizationSlug: string,
  month: string,
  init?: RequestInit,
) => {
  const [{ statements }, employees, { rows: staffMeals }] = await Promise.all([
    getPayrollStatements(
      organizationSlug,
      "org",
      {
        filterField: "month",
        filterOperator: "is",
        filterValue: month,
        pageSize: MAX_PAGE_SIZE,
        sortBy: "employeeName",
        sortDirection: "asc",
      },
      init,
    ),
    getAllEmployees(organizationSlug, init),
    fetcher<StaffMealReportResponse>(
      `/api/organizations/${organizationSlug}/reports/staff-meals?month=${month}`,
      init,
    ),
  ]);

  const start = dayjs.tz(`${month}-01`, STORE_TIMEZONE);
  const draftedIds = new Set(statements.map(({ employeeId }) => employeeId));

  // 和後端整批試算的對象一致：當月在職的員工，離職後已移出門市成員的也算
  const undrafted = employees.flatMap(({ hiredAt, id, name, terminatedAt }) =>
    !draftedIds.has(id) &&
    dayjs(hiredAt).isBefore(start.add(1, "month")) &&
    (!terminatedAt || dayjs(terminatedAt).isAfter(start))
      ? [{ id, name }]
      : [],
  );

  return { staffMeals, statements, undrafted };
};

export type MonthlyPayroll = Awaited<ReturnType<typeof getMonthlyPayroll>>;
