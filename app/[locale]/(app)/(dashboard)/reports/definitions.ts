import dayjs, { type Dayjs } from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";

import {
  DATE_FILTER_OPERATORS,
  ENUM_FILTER_OPERATORS,
  NUMBER_FILTER_OPERATORS,
  STRING_FILTER_OPERATORS,
} from "@/constants/dataGrid";
import { STORE_TIMEZONE } from "@/constants/timezone";

import type { GridColType } from "@mui/x-data-grid";

import {
  breakEvenItemFilterFieldValues,
  breakEvenItemSortFieldValues,
  customerReportFilterFieldValues,
  customerReportSortFieldValues,
  inventoryReportFilterFieldValues,
  inventoryReportSortFieldValues,
  menuEngineeringFilterFieldValues,
  menuEngineeringSortFieldValues,
  personnelCostReportFilterFieldValues,
  personnelCostReportSortFieldValues,
  promotionReportFilterFieldValues,
  promotionReportSortFieldValues,
  salesReportFilterFieldValues,
  salesReportGroupByValues,
  salesReportSortFieldValues,
  staffMealReportFilterFieldValues,
  staffMealReportSortFieldValues,
} from "@/types/api";
import type { FilterOperator } from "@/types/dataGrid";
import type { CustomerReportScope, SalesReportGroupBy } from "@/types/reports";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

export const MAX_RANGE_DAYS = 366;

export const DATE_FORMAT = "YYYY-MM-DD";

export const MONTH_FORMAT = "YYYY-MM";

export const REPORT_TABS = [
  "sales",
  "storeSales",
  "promotions",
  "inventory",
  "personnel",
  "staffMeals",
  "breakEven",
  "invoices",
  "inputInvoices",
  "menuEngineering",
  "customers",
] as const;

export type ReportTab = (typeof REPORT_TABS)[number];

export const REPORT_GRID_FIELDS: Record<
  ReportTab,
  { filterFields: readonly string[]; sortFields: readonly string[] }
> = {
  breakEven: {
    filterFields: breakEvenItemFilterFieldValues,
    sortFields: breakEvenItemSortFieldValues,
  },
  customers: {
    filterFields: customerReportFilterFieldValues,
    sortFields: customerReportSortFieldValues,
  },
  inventory: {
    filterFields: inventoryReportFilterFieldValues,
    sortFields: inventoryReportSortFieldValues,
  },
  inputInvoices: { filterFields: [], sortFields: [] },
  invoices: { filterFields: [], sortFields: [] },
  menuEngineering: {
    filterFields: menuEngineeringFilterFieldValues,
    sortFields: menuEngineeringSortFieldValues,
  },
  personnel: {
    filterFields: personnelCostReportFilterFieldValues,
    sortFields: personnelCostReportSortFieldValues,
  },
  promotions: {
    filterFields: promotionReportFilterFieldValues,
    sortFields: promotionReportSortFieldValues,
  },
  sales: {
    filterFields: salesReportFilterFieldValues,
    sortFields: salesReportSortFieldValues,
  },
  staffMeals: {
    filterFields: staffMealReportFilterFieldValues,
    sortFields: staffMealReportSortFieldValues,
  },
  storeSales: { filterFields: [], sortFields: [] },
};

export const RESET_GRID_QUERY = {
  filterField: "",
  filterOperator: "",
  filterValue: "",
  page: "1",
  quickFilterValue: "",
  sortBy: "",
  sortDirection: "",
};

export const PERSONNEL_MONEY_FIELDS = [
  "grossCents",
  "employerInsuranceCents",
  "employerPensionCents",
  "totalCents",
] as const;

export const STAFF_MEAL_MONEY_FIELDS = ["cost", "nonDeductible"] as const;

export const STAFF_MEAL_SERVING_FIELDS = ["meals", "drinks"] as const;

export const CUSTOMER_REPORT_PERIODS = ["month", "all"] as const;

export interface ReportView {
  customerPeriod: (typeof CUSTOMER_REPORT_PERIODS)[number];
  groupBy: SalesReportGroupBy;
  metric: StoreSalesMetric;
  month: string;
  period: string;
  scope: CustomerReportScope;
  since: string;
  tab: ReportTab;
  targetProfit: string;
  until: string;
}

export const toStoreDate = (date: string) => dayjs.tz(date, STORE_TIMEZONE);

export const storeToday = () => dayjs().tz(STORE_TIMEZONE).startOf("day");

export const DATE_SHORTCUTS = [
  "today",
  "yesterday",
  "thisMonth",
  "lastMonth",
] as const;

export const getShortcutRange = (shortcut: (typeof DATE_SHORTCUTS)[number]) => {
  const today = storeToday();
  const yesterday = today.subtract(1, "day");
  const monthStart = today.startOf("month");

  const [since, until] = {
    lastMonth: [monthStart.subtract(1, "month"), monthStart.subtract(1, "day")],
    thisMonth: [monthStart, today],
    today: [today, today],
    yesterday: [yesterday, yesterday],
  }[shortcut];

  return {
    since: since.format(DATE_FORMAT),
    until: until.format(DATE_FORMAT),
  };
};

export const isStoreDate = (value: string | undefined): value is string =>
  !!value &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  toStoreDate(value).format(DATE_FORMAT) === value;

export const isReportMonth = (value: string | undefined): value is string =>
  !!value &&
  /^20\d{2}-(0[1-9]|1[0-2])$/.test(value) &&
  !toStoreDate(`${value}-01`).isAfter(storeToday(), "month");

export const resolveReportMonth = (month: string | undefined) =>
  isReportMonth(month) ? month : storeToday().format(MONTH_FORMAT);

const INVOICE_PERIOD_COUNT = 30;

export const toInvoicePeriod = (date: Dayjs) =>
  date.subtract(date.month() % 2, "month").format(MONTH_FORMAT);

export const getInvoicePeriods = () => {
  const latest = toStoreDate(`${toInvoicePeriod(storeToday())}-01`);

  return Array.from({ length: INVOICE_PERIOD_COUNT }, (_, index) =>
    latest.subtract(index * 2, "month").format(MONTH_FORMAT),
  );
};

export const getInvoicePeriodMonths = (period: string) => {
  const start = toStoreDate(`${period}-01`);

  return [start, start.add(1, "month")] as const;
};

export const isInvoicePeriodTab = (tab: ReportTab) =>
  tab === "invoices" || tab === "inputInvoices";

const isTargetProfit = (value: string | undefined): value is string =>
  !!value && /^\d{1,10}(\.\d{1,2})?$/.test(value);

export const isItemGroupBy = (groupBy: SalesReportGroupBy) =>
  groupBy === "menuItem" || groupBy === "category";

export const SALES_MONEY_FIELDS = [
  "revenue",
  "discount",
  "refunded",
  "net",
] as const;

export const SALES_ITEM_FIELDS = [
  "quantity",
  "refundedQuantity",
  "likes",
  "dislikes",
] as const;

const STORE_SALES_METRICS = ["net", "revenue", "orders", "quantity"] as const;

export type StoreSalesMetric = (typeof STORE_SALES_METRICS)[number];

export const getStoreSalesMetrics = (groupBy: SalesReportGroupBy) =>
  STORE_SALES_METRICS.filter(
    (metric) => metric !== "quantity" || isItemGroupBy(groupBy),
  );

export const resolveStoreSalesMetric = (
  metric: string | undefined,
  groupBy: SalesReportGroupBy,
) =>
  getStoreSalesMetrics(groupBy).find((value) => value === metric) ??
  STORE_SALES_METRICS[0];

export const SALES_GROUP_COLUMN_TYPES = {
  category: "string",
  day: "date",
  hour: "number",
  menuItem: "string",
  mode: "singleSelect",
  paymentMethod: "singleSelect",
} as const satisfies Record<SalesReportGroupBy, GridColType>;

const SALES_GROUP_FILTER_OPERATORS: Record<
  (typeof SALES_GROUP_COLUMN_TYPES)[SalesReportGroupBy],
  readonly FilterOperator[]
> = {
  date: DATE_FILTER_OPERATORS,
  number: NUMBER_FILTER_OPERATORS,
  singleSelect: ENUM_FILTER_OPERATORS,
  string: STRING_FILTER_OPERATORS,
};

export const getSalesGroupField = (groupBy: SalesReportGroupBy) =>
  isItemGroupBy(groupBy) ? "name" : "key";

const getSalesNumberFields = (groupBy: SalesReportGroupBy) => [
  "orders" as const,
  ...SALES_MONEY_FIELDS,
  ...(isItemGroupBy(groupBy) ? SALES_ITEM_FIELDS : []),
];

export const getSalesFields = (groupBy: SalesReportGroupBy) => [
  getSalesGroupField(groupBy),
  ...getSalesNumberFields(groupBy),
];

export const getSalesFilterOperators = (
  groupBy: SalesReportGroupBy,
  filterField: string | undefined,
): readonly FilterOperator[] => {
  if (filterField === getSalesGroupField(groupBy))
    return SALES_GROUP_FILTER_OPERATORS[SALES_GROUP_COLUMN_TYPES[groupBy]];

  return getSalesNumberFields(groupBy).some((field) => field === filterField)
    ? NUMBER_FILTER_OPERATORS
    : [];
};

export const isValidRange = (since: string, until: string) => {
  const start = toStoreDate(since);
  const end = toStoreDate(until);

  return (
    !end.isBefore(start, "day") &&
    end.diff(start, "day") < MAX_RANGE_DAYS &&
    !end.isAfter(storeToday(), "day")
  );
};

export const getDefaultReportMonth = (tab: ReportTab) =>
  (tab === "breakEven" || tab === "customers"
    ? storeToday()
    : storeToday().subtract(1, "month")
  ).format(MONTH_FORMAT);

export const resolveReportView = (
  {
    customerPeriod,
    groupBy: rawGroupBy,
    metric,
    month,
    period,
    scope,
    since,
    tab,
    targetProfit,
    until,
  }: {
    customerPeriod?: string;
    groupBy?: string;
    metric?: string;
    month?: string;
    period?: string;
    scope?: string;
    since?: string;
    tab?: string;
    targetProfit?: string;
    until?: string;
  },
  tabs: readonly ReportTab[],
): ReportView => {
  const today = storeToday();
  const hasRange =
    isStoreDate(since) && isStoreDate(until) && isValidRange(since, until);
  const groupBy =
    salesReportGroupByValues.find((value) => value === rawGroupBy) ?? "day";
  const resolvedTab = tabs.find((value) => value === tab) ?? tabs[0];

  return {
    customerPeriod: customerPeriod === "all" ? "all" : "month",
    groupBy,
    metric: resolveStoreSalesMetric(metric, groupBy),
    month: isReportMonth(month) ? month : getDefaultReportMonth(resolvedTab),
    period:
      period && getInvoicePeriods().includes(period)
        ? period
        : toInvoicePeriod(today.subtract(1, "month")),
    scope: scope === "brand" ? "brand" : "store",
    since: hasRange ? since : today.startOf("month").format(DATE_FORMAT),
    tab: resolvedTab,
    targetProfit: isTargetProfit(targetProfit) ? targetProfit : "",
    until: hasRange ? until : today.format(DATE_FORMAT),
  };
};

export const getReportQuery = ({
  customerPeriod,
  groupBy,
  month,
  period,
  since,
  tab,
  targetProfit,
  until,
}: ReportView) =>
  new URLSearchParams(
    tab === "personnel" || tab === "staffMeals"
      ? { month }
      : isInvoicePeriodTab(tab)
        ? { period }
        : tab === "breakEven"
          ? { month, ...(targetProfit && { targetProfit }) }
          : tab === "customers"
            ? { period: customerPeriod === "all" ? "all" : month }
            : {
                since: toStoreDate(since).format(),
                until: toStoreDate(until).add(1, "day").format(),
                ...((tab === "sales" || tab === "storeSales") && { groupBy }),
              },
  ).toString();

const REPORT_PATHS: Record<ReportTab, string> = {
  breakEven: "break-even",
  customers: "customers",
  inputInvoices: "input-invoices",
  inventory: "inventory",
  invoices: "invoices",
  menuEngineering: "menu-engineering",
  personnel: "personnel",
  promotions: "promotions",
  sales: "sales",
  staffMeals: "staff-meals",
  storeSales: "store-sales",
};

export const getReportPath = (
  organizationSlug: string,
  { scope, tab }: Pick<ReportView, "scope" | "tab">,
) =>
  tab === "customers" && scope === "brand"
    ? "/api/customer-reports"
    : `/api/organizations/${organizationSlug}/reports/${REPORT_PATHS[tab]}`;

const scaleFilterValue = (
  filterValue: string,
  scale: (value: number) => number,
) =>
  filterValue
    .split(",")
    .map((value) =>
      value && Number.isFinite(Number(value))
        ? String(scale(Number(value)))
        : value,
    )
    .join(",");

const toReportGridQuery = (tab: ReportTab, params: URLSearchParams) => {
  const filterField = params.get("filterField");
  const filterValue = params.get("filterValue");

  if (
    tab === "personnel" &&
    filterValue &&
    PERSONNEL_MONEY_FIELDS.some((field) => field === filterField)
  )
    params.set(
      "filterValue",
      scaleFilterValue(filterValue, (value) => Math.round(value * 100)),
    );

  if (
    (tab === "breakEven" || tab === "menuEngineering") &&
    filterValue &&
    filterField === "grossMarginRate"
  )
    params.set(
      "filterValue",
      scaleFilterValue(filterValue, (value) =>
        Number((value / 100).toPrecision(15)),
      ),
    );

  return params.toString();
};

export const getReportUrl = (
  organizationSlug: string,
  view: ReportView,
  gridParams: URLSearchParams,
) =>
  `${getReportPath(organizationSlug, view)}?${
    isInvoicePeriodTab(view.tab) || view.tab === "storeSales"
      ? getReportQuery(view)
      : `${getReportQuery(view)}&${toReportGridQuery(view.tab, gridParams)}`
  }`;
