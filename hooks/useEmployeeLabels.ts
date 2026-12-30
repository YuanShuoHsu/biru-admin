import { useMemo } from "react";

import { useTranslations } from "next-intl";

import type { AttendanceEmployeeSummary } from "@/types/attendance";

// 同名的員工加上帳號，才不會選錯人
export const useEmployeeLabels = (
  employees: Pick<AttendanceEmployeeSummary, "email" | "id" | "name">[],
) => {
  const tAttendance = useTranslations("attendance");

  return useMemo(() => {
    const duplicateNames = new Set(
      employees
        .map(({ name }) => name)
        .filter((name, index, names) => names.indexOf(name) !== index),
    );

    return new Map(
      employees.map(({ email, id, name }) => [
        id,
        duplicateNames.has(name)
          ? tAttendance("schedule.employeeWithEmail", { email, name })
          : name,
      ]),
    );
  }, [employees, tAttendance]);
};
