import { MAX_PAGE_SIZE } from "@/constants/pagination";

import type {
  AttendanceRequestFilterField,
  AttendanceRequestSortField,
} from "@/types/attendance";

import type { GridQuery } from "@/utils/dataGrid";

type RequestQuery = GridQuery<
  AttendanceRequestFilterField,
  AttendanceRequestSortField
>;

export const ALL_ROWS_QUERY = { pageSize: MAX_PAGE_SIZE };

// 要本人回覆的只有同事邀請換班和主管提議撤銷加班，分開抓才不會被新的申請擠到後面幾頁
export const SWAP_INVITATIONS_QUERY: RequestQuery = {
  filterField: "status",
  filterOperator: "is",
  filterValue: "counterpartPending",
  pageSize: MAX_PAGE_SIZE,
};

export const LATEST_OVERTIME_QUERY: RequestQuery = {
  filterField: "kind",
  filterOperator: "is",
  filterValue: "overtime",
  pageSize: MAX_PAGE_SIZE,
  sortBy: "startsAt",
  sortDirection: "desc",
};
