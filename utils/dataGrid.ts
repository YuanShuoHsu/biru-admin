import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";

import { NO_VALUE_FILTER_OPERATORS } from "@/constants/dataGrid";
import {
  DEFAULT_PAGE,
  DEFAULT_PAGE_SIZE,
  resolvePagination,
} from "@/constants/pagination";

import { STORE_TIMEZONE } from "@/constants/timezone";

import { sortDirectionValues } from "@/types/api";

import type { FilterOperator, SortDirection } from "@/types/dataGrid";

import { toFetchError } from "@/utils/errors";
import { fetchOrNetworkError } from "@/utils/fetcher";

import type {
  GridFilterItem,
  GridFilterModel,
  GridPaginationModel,
  GridRowSelectionModel,
  GridSortModel,
} from "@mui/x-data-grid";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

export interface GridQuery<
  FilterField extends string,
  SortField extends string,
> {
  page?: number;
  pageSize?: number;
  filterField?: FilterField;
  filterOperator?: FilterOperator;
  filterValue?: string;
  quickFilterEnums?: string[];
  quickFilterValue?: string;
  sortBy?: SortField;
  sortDirection?: SortDirection;
}

export const getGridSearchParams = <
  FilterField extends string,
  SortField extends string,
>({
  page = DEFAULT_PAGE,
  pageSize = DEFAULT_PAGE_SIZE,
  filterField,
  filterOperator,
  filterValue,
  quickFilterEnums,
  quickFilterValue,
  sortBy,
  sortDirection,
}: GridQuery<FilterField, SortField>) => {
  const isNoValueOperator =
    filterOperator && NO_VALUE_FILTER_OPERATORS.includes(filterOperator);

  const params = new URLSearchParams({
    limit: String(pageSize),
    offset: String((page - 1) * pageSize),
    ...(sortBy && { sortBy }),
    ...(sortDirection && { sortDirection }),
    ...(filterField &&
      filterOperator &&
      (filterValue || isNoValueOperator) && {
        filterField,
        filterOperator,
        ...(filterValue && { filterValue }),
      }),
    ...(quickFilterValue && { quickFilterValue }),
  });

  for (const entry of quickFilterEnums || [])
    params.append("quickFilterEnums", entry);

  return params;
};

export const isFilteredOrSorted = (
  filterModel: GridFilterModel,
  sortModel: GridSortModel,
) =>
  sortModel.length > 0 ||
  (filterModel.quickFilterValues || []).some((value) => value.trim() !== "") ||
  filterModel.items.some(
    ({ operator, value }) =>
      NO_VALUE_FILTER_OPERATORS.includes(operator) ||
      (Array.isArray(value) ? value.length > 0 : value != null && value !== ""),
  );

export const getFilterItemParams = (filterItem?: GridFilterItem) => {
  const isNoValueOperator =
    !!filterItem?.operator &&
    NO_VALUE_FILTER_OPERATORS.includes(filterItem.operator);
  const filterValueString = Array.isArray(filterItem?.value)
    ? filterItem.value.join(",")
    : filterItem?.value != null
      ? String(filterItem.value)
      : "";
  const hasFilterValue = Array.isArray(filterItem?.value)
    ? filterItem.value.length > 0
    : !!filterValueString;

  return {
    ...(filterItem?.field &&
      filterItem?.operator &&
      (hasFilterValue || isNoValueOperator) && {
        filterField: filterItem.field,
        filterOperator: filterItem.operator,
        ...(filterValueString && { filterValue: filterValueString }),
      }),
  };
};

type QuickFilterEnumOptions = Record<
  string,
  { label: string; value: string }[]
>;

export const getQuickFilterEnums = (
  quickFilterValue: string,
  enumOptions: QuickFilterEnumOptions,
) => {
  const keyword = quickFilterValue.trim().toLocaleLowerCase();
  if (!keyword) return [];

  return Object.entries(enumOptions).flatMap(([field, options]) => {
    const values = options
      .filter(({ label }) => label.toLocaleLowerCase().includes(keyword))
      .map(({ value }) => value);

    return values.length ? [`${field}:${values.join(",")}`] : [];
  });
};

interface GridSearchParams {
  filterField?: string;
  filterOperator?: string;
  filterValue?: string;
  organization?: string;
  page?: string;
  pageSize?: string;
  quickFilterEnums?: string | string[];
  quickFilterValue?: string;
  sortBy?: string;
  sortDirection?: string;
}

interface ResolveGridSearchParamsOptions<
  SortField extends string,
  FilterField extends string,
  FilterOperator extends string,
> {
  searchParams: GridSearchParams;
  sortFields: readonly SortField[];
  filterFields: readonly FilterField[];
  filterOperators: readonly FilterOperator[];
  defaultPageSize?: number;
  organizationSlug?: string;
}

export const resolveGridSearchParams = <
  SortField extends string,
  FilterField extends string,
  FilterOperator extends string,
>({
  searchParams,
  sortFields,
  filterFields,
  filterOperators,
  organizationSlug,
  defaultPageSize,
}: ResolveGridSearchParamsOptions<SortField, FilterField, FilterOperator>) => {
  const {
    filterField: rawFilterField,
    filterOperator: rawFilterOperator,
    filterValue,
    organization,
    page: rawPage,
    pageSize: rawPageSize,
    quickFilterEnums: rawQuickFilterEnums,
    quickFilterValue,
    sortBy: rawSortBy,
    sortDirection: rawSortDirection,
    ...restSearchParams
  } = searchParams;

  const { page, pageSize } = resolvePagination(
    rawPage,
    rawPageSize,
    defaultPageSize,
  );

  const sortBy = sortFields.find((field) => field === rawSortBy);
  const sortDirection = sortDirectionValues.find(
    (direction) => direction === rawSortDirection,
  );

  const filterField = filterFields.find((field) => field === rawFilterField);
  const filterOperator = filterOperators.find(
    (operator) => operator === rawFilterOperator,
  );
  const isNoValueOperator =
    !!filterOperator && NO_VALUE_FILTER_OPERATORS.includes(filterOperator);
  const hasFilter =
    !!filterField && !!filterOperator && (!!filterValue || isNoValueOperator);

  const isNormalized =
    (!organizationSlug || organization === organizationSlug) &&
    rawQuickFilterEnums === undefined &&
    rawPage === String(page) &&
    rawPageSize === String(pageSize) &&
    rawSortBy === sortBy &&
    rawSortDirection === sortDirection &&
    !!sortBy === !!sortDirection &&
    rawFilterField === filterField &&
    rawFilterOperator === filterOperator &&
    !!(filterField || filterOperator || filterValue) === hasFilter;

  return {
    filterField,
    filterOperator,
    filterValue,
    page,
    pageSize,
    quickFilterValue,
    redirectParams: isNormalized
      ? null
      : new URLSearchParams({
          ...restSearchParams,
          ...(organizationSlug && { organization: organizationSlug }),
          page: String(page),
          pageSize: String(pageSize),
          ...(sortBy && sortDirection && { sortBy, sortDirection }),
          ...(hasFilter &&
            filterField &&
            filterOperator && {
              filterField,
              filterOperator,
              ...(filterValue && { filterValue }),
            }),
          ...(quickFilterValue && { quickFilterValue }),
        }),
    sortBy,
    sortDirection,
  };
};

export const getDataGridFilterSortParams = (
  filterModel: GridFilterModel,
  sortModel: GridSortModel,
  enumOptions?: QuickFilterEnumOptions,
) => {
  const quickFilterValue = (filterModel.quickFilterValues || [])
    .join(" ")
    .trim();

  const params = new URLSearchParams({
    ...getFilterItemParams(filterModel.items[0]),
    ...(quickFilterValue && { quickFilterValue }),
    ...(sortModel[0]?.field && { sortBy: sortModel[0].field }),
    ...(sortModel[0]?.sort && { sortDirection: sortModel[0].sort }),
  });

  if (quickFilterValue && enumOptions)
    for (const entry of getQuickFilterEnums(quickFilterValue, enumOptions))
      params.append("quickFilterEnums", entry);

  return params;
};

export const getDataGridSearchParams = (
  paginationModel: GridPaginationModel,
  filterModel: GridFilterModel,
  sortModel: GridSortModel,
  enumOptions?: QuickFilterEnumOptions,
) =>
  new URLSearchParams([
    ["limit", String(paginationModel.pageSize)],
    ["offset", String(paginationModel.page * paginationModel.pageSize)],
    ...getDataGridFilterSortParams(filterModel, sortModel, enumOptions),
  ]);

export const getSelectedRows = <Row extends { id: string }>(
  rows: Row[],
  { ids, type }: GridRowSelectionModel,
) => rows.filter(({ id }) => ids.has(id) === (type === "include"));

export const toExportDate = (value?: dayjs.ConfigType) =>
  typeof value === "string" && /^\d{4}-\d{2}(-\d{2})?$/.test(value)
    ? value
    : dayjs(value).tz(STORE_TIMEZONE).format("YYYY-MM-DD");

export const getExportDateRange = (dates: (string | null | undefined)[]) => {
  const sorted = dates.filter((date): date is string => !!date).toSorted();
  const first = sorted[0];
  const last = sorted.at(-1);

  return first === last ? first : `${first}~${last}`;
};

export const getSoleValue = (values: (string | null | undefined)[]) =>
  new Set(values).size === 1 ? (values[0] ?? undefined) : undefined;

export const getExportFileName = (...parts: (string | null | undefined)[]) =>
  parts
    .filter(Boolean)
    .join("_")
    .replace(/[\\/:*?"<>|]/g, "-");

export const fetchFile = async (
  path: string,
  { fallbackMessage, locale }: { fallbackMessage: string; locale: string },
) => {
  const response = await fetchOrNetworkError(
    `${process.env.NEXT_PUBLIC_NEST_URL}${path}`,
    {
      credentials: "include",
      headers: { "Accept-Language": locale },
    },
  );

  if (!response.ok) {
    const { message } = response.headers
      .get("content-type")
      ?.includes("application/json")
      ? await response.json().catch(() => ({}))
      : {};

    throw toFetchError({
      message: message || fallbackMessage,
      status: response.status,
    });
  }

  return response.blob();
};

export const saveFile = (url: string, fileName: string) => {
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
};

export const downloadCsv = async (
  path: string,
  fileName: string,
  options: { fallbackMessage: string; locale: string },
) => {
  const url = URL.createObjectURL(await fetchFile(path, options));
  saveFile(url, `${fileName}.csv`);
  URL.revokeObjectURL(url);
};
