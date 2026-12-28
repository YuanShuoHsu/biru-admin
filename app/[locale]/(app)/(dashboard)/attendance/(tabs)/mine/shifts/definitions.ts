import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";

import { STORE_TIMEZONE } from "@/constants/timezone";

import type {
  AttendanceShift,
  AttendanceShiftFilterField,
  AttendanceShiftSortField,
} from "@/types/attendance";

import type { GridQuery } from "@/utils/dataGrid";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

export type MyShiftsPeriod = "all" | "past" | "upcoming";

export const getMyShiftsQuery = (
  period: MyShiftsPeriod,
): GridQuery<AttendanceShiftFilterField, AttendanceShiftSortField> => ({
  ...(period !== "all" && {
    filterField: "startsAt",
    filterOperator: period === "upcoming" ? "onOrAfter" : "before",
    filterValue: dayjs().tz(STORE_TIMEZONE).format("YYYY-MM-DD"),
  }),
  sortBy: "startsAt",
  sortDirection: period === "upcoming" ? "asc" : "desc",
});

export const isShiftStarted = ({
  startsAt,
}: Pick<AttendanceShift, "startsAt">) => !dayjs(startsAt).isAfter(dayjs());
