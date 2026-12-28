import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";

import { MAX_PAGE_SIZE } from "@/constants/pagination";
import { STORE_TIMEZONE } from "@/constants/timezone";

import { getAttendanceMembers, getPayrollStatements } from "@/utils/attendance";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

export const getMonthlyPayroll = async (
  organizationSlug: string,
  month: string,
  init?: RequestInit,
) => {
  const [{ statements }, { members }] = await Promise.all([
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
    getAttendanceMembers(
      organizationSlug,
      { pageSize: MAX_PAGE_SIZE, sortBy: "name", sortDirection: "asc" },
      init,
    ),
  ]);

  const start = dayjs.tz(`${month}-01`, STORE_TIMEZONE);
  const draftedIds = new Set(statements.map(({ employeeId }) => employeeId));

  // 和後端整批試算的對象一致：當月在職的員工
  const undrafted = members.flatMap(({ employee, name }) =>
    employee &&
    !draftedIds.has(employee.id) &&
    dayjs(employee.hiredAt).isBefore(start.add(1, "month")) &&
    (!employee.terminatedAt || dayjs(employee.terminatedAt).isAfter(start))
      ? [{ id: employee.id, name }]
      : [],
  );

  return { statements, undrafted };
};

export type MonthlyPayroll = Awaited<ReturnType<typeof getMonthlyPayroll>>;
