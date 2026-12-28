// https://swr.vercel.app/docs/pagination#useswrinfinite

import useSWRInfinite from "swr/infinite";

import { attendancePath } from "@/utils/attendance";
import { getGridSearchParams, type GridQuery } from "@/utils/dataGrid";

interface AttendancePage<Row> {
  data: Row[];
  total: number;
}

export const useAttendancePages = <Row>(
  organizationSlug: string | undefined,
  resource: string,
  query: GridQuery<string, string>,
  initialPage: AttendancePage<Row> = { data: [], total: 0 },
) => {
  const {
    data: pages = [initialPage],
    isValidating,
    mutate,
    setSize,
    size,
  } = useSWRInfinite<AttendancePage<Row>>(
    (index: number) =>
      organizationSlug
        ? `${attendancePath(organizationSlug, "me", resource)}?${getGridSearchParams({ ...query, page: index + 1 })}`
        : null,
    { fallbackData: [initialPage] },
  );

  const rows = pages.flatMap(({ data }) => data);

  return {
    hasMore: rows.length < (pages.at(-1)?.total ?? 0),
    loadingMore: isValidating && pages.length < size,
    mutate,
    onLoadMore: () => void setSize(size + 1),
    rows,
  };
};
