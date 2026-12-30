"use client";

import dayjs, { type Dayjs } from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { enqueueSnackbar } from "notistack";
import { useMemo, useState } from "react";
import { NumericFormat } from "react-number-format";
import useSWR from "swr";

import {
  CUSTOMER_REPORT_PERIODS,
  DATE_FORMAT,
  DATE_SHORTCUTS,
  getDefaultReportMonth,
  getInvoicePeriodMonths,
  getInvoicePeriods,
  getReportPath,
  getReportQuery,
  getReportUrl,
  getSalesGroupField,
  getShortcutRange,
  getStoreSalesMetrics,
  isInvoicePeriodTab,
  isItemGroupBy,
  isValidRange,
  MAX_RANGE_DAYS,
  MONTH_FORMAT,
  PERSONNEL_MONEY_FIELDS,
  type ReportTab,
  type ReportView,
  RESET_GRID_QUERY,
  resolveStoreSalesMetric,
  SALES_GROUP_COLUMN_TYPES,
  SALES_ITEM_FIELDS,
  SALES_MONEY_FIELDS,
  STAFF_MEAL_MONEY_FIELDS,
  STAFF_MEAL_SERVING_FIELDS,
  type StoreSalesMetric,
  toStoreDate,
} from "./definitions";
import InputInvoices from "./InputInvoices";
import InvoiceReconciliation from "./InvoiceReconciliation";
import { getInvoiceStoreColumns } from "./InvoiceReconciliation/definitions";
import MenuEngineeringChart from "./MenuEngineeringChart";
import OffPeakHours from "./OffPeakHours";
import StoreSales from "./StoreSales";

import DataGrid from "@/components/DataGrid";
import EmptyCell, { renderEmptyableCell } from "@/components/EmptyCell";
import ErrorAlert from "@/components/ErrorAlert";
import OrderLink from "@/components/OrderLink";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";
import { DEFAULT_PAGE_SIZE, getPageSizeOptions } from "@/constants/pagination";
import { STORE_TIMEZONE } from "@/constants/timezone";

import { useCsvDownload } from "@/hooks/useCsvDownload";
import { useDataGridQueryState } from "@/hooks/useDataGridQueryState";
import {
  useDateFilterOperators,
  useEnumFilterOperators,
  useNumberFilterOperators,
  useStringFilterOperators,
} from "@/hooks/useFilterOperators";
import { useFormatMoney } from "@/hooks/useFormatMoney";
import { useMonthFormat } from "@/hooks/useMonthFormat";
import { useRoutes } from "@/hooks/useRoutes";
import { useUpdateQuery } from "@/hooks/useUpdateQuery";

import {
  CardGiftcard,
  Diversity3,
  Download,
  EmojiEvents,
  Handshake,
  PictureAsPdf,
  Settings,
} from "@mui/icons-material";
import {
  Alert,
  Button,
  Chip,
  MenuItem,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import {
  type GridColDef,
  type GridRenderCellParams,
  useGridApiRef,
  type ValueOptions,
} from "@mui/x-data-grid";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import type { PickerChangeHandlerContext } from "@mui/x-date-pickers/models";

import {
  invoiceAnomalyKindValues,
  invoiceStatusValues,
  leaderboardScopeValues,
  menuEngineeringCategoryValues,
  salesReportGroupByValues,
} from "@/types/api";
import type { FilterOperator, SortDirection } from "@/types/dataGrid";
import type { ApiOrderMode } from "@/types/orderMode";
import type { OrderPaymentMethod } from "@/types/orders";
import type { Organization } from "@/types/organizations";
import type {
  BreakEvenItemRow,
  BreakEvenReportResponse,
  CustomerReportResponse,
  CustomerReportScope,
  InputInvoiceReportResponse,
  InventoryReportResponse,
  InventoryReportRow,
  InvoiceAnomaly,
  InvoicePeriodReportResponse,
  MenuEngineeringReportResponse,
  MenuEngineeringRow,
  PersonnelCostReportResponse,
  PersonnelCostReportRow,
  PromotionReportResponse,
  SalesReportGroupBy,
  SalesReportResponse,
  SalesReportRow,
  StaffMealReportResponse,
  StoreSalesReportResponse,
} from "@/types/reports";

import { fromCents } from "@/utils/attendance";
import {
  fetchFile,
  getDataGridSearchParams,
  getExportDateRange,
  getExportFileName,
  saveFile,
} from "@/utils/dataGrid";
import {
  getIngredientEnumOptions,
  getMenuEngineeringEnumOptions,
  getOrderEnumOptions,
} from "@/utils/enumOptions";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";
import { localize } from "@/utils/locale";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

const ToolbarStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  flexWrap: "wrap",
  gap: theme.spacing(2),
}));

const TotalsStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  columnGap: theme.spacing(3),
  rowGap: theme.spacing(0.5),
}));

const GroupByTextField = styled(TextField)({
  minWidth: 160,
});

const SummaryStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
}));

const PERCENT_FORMAT = {
  maximumFractionDigits: 1,
  style: "percent",
} as const;

const BREAK_EVEN_MONEY_FIELDS = ["revenue", "grossProfit", "cost"] as const;

const BREAK_EVEN_SALES_SUMMARY = [
  "revenue",
  "outputTax",
  "inputTax",
  "businessTaxPayable",
  "salesExcludingTax",
  "costOfGoodsSold",
  "paymentFees",
] as const;

const BREAK_EVEN_PROFIT_SUMMARY = [
  "preTaxProfit",
  "incomeTax",
  "afterTaxProfit",
] as const;

const BREAK_EVEN_RATE_SUMMARY = [
  "costOfGoodsSoldRate",
  "grossMarginRate",
  "paymentFeeRate",
] as const;

const BREAK_EVEN_TARGET_SUMMARY = [
  "breakEvenRevenue",
  "dailyBreakEvenRevenue",
  "remainingDailyBreakEvenRevenue",
  "targetRevenue",
  "dailyTargetRevenue",
] as const;

const MENU_ENGINEERING_MONEY_FIELDS = [
  "revenue",
  "cost",
  "grossProfit",
  "unitGrossProfit",
] as const;

const INVENTORY_FIELDS = [
  "opening",
  "received",
  "transferredIn",
  "transferredOut",
  "consumed",
  "wasted",
  "adjusted",
  "closing",
  "theoreticalConsumption",
  "actualConsumption",
  "variance",
] as const;

const INVOICE_SUMMARY = [
  "issued",
  "deemedSales",
  "voided",
  "allowances",
  "net",
] as const;

const PROMOTION_COUNT_FIELDS = ["orders", "quantity"] as const;

const PERSONNEL_MONEY_LABELS = {
  employerInsuranceCents: "employerInsurance",
  employerPensionCents: "employerPension",
  grossCents: "gross",
  totalCents: "total",
} as const;

const REPORT_DATA_GRID_PROPS = {
  ...DATA_GRID_PROPS,
  slotProps: {
    ...DATA_GRID_PROPS.slotProps,
    toolbar: { disableExport: true },
  },
};

interface ReportGridState {
  breakEven?: BreakEvenReportResponse;
  customers?: CustomerReportResponse;
  filterField?: string;
  filterOperator?: FilterOperator;
  filterValue?: string;
  inputInvoices?: InputInvoiceReportResponse;
  inventory?: InventoryReportResponse;
  invoices?: InvoicePeriodReportResponse;
  menuEngineering?: MenuEngineeringReportResponse;
  page: number;
  pageSize: number;
  personnel?: PersonnelCostReportResponse;
  promotions?: PromotionReportResponse;
  quickFilterValue?: string;
  sales?: SalesReportResponse;
  sortBy?: string;
  sortDirection?: SortDirection;
  staffMeals?: StaffMealReportResponse;
  storeSales?: StoreSalesReportResponse;
}

interface ReportTableProps extends ReportGridState {
  canViewWastedCost: boolean;
  loading: boolean;
  organization: Organization;
  view: ReportView;
}

const ReportTable = ({
  breakEven: initialBreakEven,
  canViewWastedCost,
  customers: initialCustomers,
  filterField,
  filterOperator,
  filterValue,
  inputInvoices: initialInputInvoices,
  inventory: initialInventory,
  invoices: initialInvoices,
  loading,
  menuEngineering: initialMenuEngineering,
  organization,
  page,
  pageSize,
  personnel: initialPersonnel,
  promotions: initialPromotions,
  quickFilterValue,
  sales: initialSales,
  sortBy,
  sortDirection,
  staffMeals: initialStaffMeals,
  storeSales: initialStoreSales,
  view,
}: ReportTableProps) => {
  const currency = organization.currency ?? "";

  const { groupBy, metric, tab } = view;

  const {
    filterModel,
    handleFilterModelChange,
    handlePaginationModelChange,
    handleSortModelChange,
    paginationModel,
    sortModel,
  } = useDataGridQueryState({
    filterField,
    filterOperator,
    filterValue,
    page,
    pageSize,
    quickFilterValue,
    sortBy,
    sortDirection,
  });

  const apiRef = useGridApiRef();
  const reconciliationApiRef = useGridApiRef();

  const dateFilterOperators = useDateFilterOperators();
  const enumFilterOperators = useEnumFilterOperators();
  const numberFilterOperators = useNumberFilterOperators();
  const stringFilterOperators = useStringFilterOperators();

  const format = useFormatter();

  const formatMoney = useFormatMoney();

  const monthFormat = useMonthFormat();

  const locale = useLocale();

  const tAttendance = useTranslations("attendance");
  const tInventory = useTranslations("inventory");
  const tOrder = useTranslations("order");
  const tOrders = useTranslations("orders");
  const tReports = useTranslations("reports");

  const enumOptions = useMemo(
    () => getIngredientEnumOptions(tInventory),
    [tInventory],
  );

  const menuEngineeringEnumOptions = useMemo(
    () => getMenuEngineeringEnumOptions(tReports),
    [tReports],
  );

  const salesValueOptions = useMemo<
    Partial<Record<SalesReportGroupBy, ValueOptions[]>>
  >(() => {
    const { mode, paymentMethod } = getOrderEnumOptions(tOrder, tOrders);

    return { mode, paymentMethod };
  }, [tOrder, tOrders]);

  const reportUrl = getReportUrl(
    organization.slug,
    view,
    getDataGridSearchParams(
      paginationModel,
      filterModel,
      sortModel,
      tab === "inventory"
        ? enumOptions
        : tab === "menuEngineering"
          ? menuEngineeringEnumOptions
          : undefined,
    ),
  );

  const swrOptions = {
    keepPreviousData: true,
    onSuccess: () => {
      setTimeout(() => {
        apiRef.current?.autosizeColumns(autosizeOptions);
        reconciliationApiRef.current?.autosizeColumns(autosizeOptions);
      }, 0);
    },
  };

  const {
    data: sales,
    error: salesError,
    isValidating: isValidatingSales,
    mutate: mutateSales,
  } = useSWR(
    !loading && tab === "sales" ? reportUrl : null,
    (url: string) => fetcher<SalesReportResponse>(url),
    { ...swrOptions, fallbackData: initialSales },
  );

  const {
    data: inventory,
    error: inventoryError,
    isValidating: isValidatingInventory,
    mutate: mutateInventory,
  } = useSWR(
    !loading && tab === "inventory" ? reportUrl : null,
    (url: string) => fetcher<InventoryReportResponse>(url),
    { ...swrOptions, fallbackData: initialInventory },
  );

  const {
    data: personnel,
    error: personnelError,
    isValidating: isValidatingPersonnel,
    mutate: mutatePersonnel,
  } = useSWR(
    !loading && tab === "personnel" ? reportUrl : null,
    (url: string) => fetcher<PersonnelCostReportResponse>(url),
    { ...swrOptions, fallbackData: initialPersonnel },
  );

  const {
    data: breakEven,
    error: breakEvenError,
    isValidating: isValidatingBreakEven,
    mutate: mutateBreakEven,
  } = useSWR(
    !loading && tab === "breakEven" ? reportUrl : null,
    (url: string) => fetcher<BreakEvenReportResponse>(url),
    { ...swrOptions, fallbackData: initialBreakEven },
  );

  const {
    data: invoices,
    error: invoicesError,
    isValidating: isValidatingInvoices,
    mutate: mutateInvoices,
  } = useSWR(
    !loading && tab === "invoices" ? reportUrl : null,
    (url: string) => fetcher<InvoicePeriodReportResponse>(url),
    { ...swrOptions, fallbackData: initialInvoices },
  );

  const {
    data: menuEngineering,
    error: menuEngineeringError,
    isValidating: isValidatingMenuEngineering,
    mutate: mutateMenuEngineering,
  } = useSWR(
    !loading && tab === "menuEngineering" ? reportUrl : null,
    (url: string) => fetcher<MenuEngineeringReportResponse>(url),
    { ...swrOptions, fallbackData: initialMenuEngineering },
  );

  const {
    data: customers,
    error: customersError,
    isValidating: isValidatingCustomers,
    mutate: mutateCustomers,
  } = useSWR(
    !loading && tab === "customers" ? reportUrl : null,
    (url: string) => fetcher<CustomerReportResponse>(url),
    { ...swrOptions, fallbackData: initialCustomers },
  );

  const {
    data: staffMeals,
    error: staffMealsError,
    isValidating: isValidatingStaffMeals,
    mutate: mutateStaffMeals,
  } = useSWR(
    !loading && tab === "staffMeals" ? reportUrl : null,
    (url: string) => fetcher<StaffMealReportResponse>(url),
    { ...swrOptions, fallbackData: initialStaffMeals },
  );

  const {
    data: inputInvoices,
    error: inputInvoicesError,
    isValidating: isValidatingInputInvoices,
    mutate: mutateInputInvoices,
  } = useSWR(
    !loading && tab === "inputInvoices" ? reportUrl : null,
    (url: string) => fetcher<InputInvoiceReportResponse>(url),
    { ...swrOptions, fallbackData: initialInputInvoices },
  );

  const {
    data: promotions,
    error: promotionsError,
    isValidating: isValidatingPromotions,
    mutate: mutatePromotions,
  } = useSWR(
    !loading && tab === "promotions" ? reportUrl : null,
    (url: string) => fetcher<PromotionReportResponse>(url),
    { ...swrOptions, fallbackData: initialPromotions },
  );

  const {
    data: storeSales,
    error: storeSalesError,
    isValidating: isValidatingStoreSales,
    mutate: mutateStoreSales,
  } = useSWR(
    !loading && tab === "storeSales" ? reportUrl : null,
    (url: string) => fetcher<StoreSalesReportResponse>(url),
    { ...swrOptions, fallbackData: initialStoreSales },
  );

  const formatRate = (value: number) => format.number(value, PERCENT_FORMAT);

  const salesColumns = useMemo<GridColDef[]>(() => {
    const isItemGroup = isItemGroupBy(groupBy);

    const groupLabel = ({ key, name }: SalesReportRow) => {
      switch (groupBy) {
        case "day":
          return format.dateTime(
            dayjs.tz(key, STORE_TIMEZONE).toDate(),
            "date",
          );
        case "hour":
          return `${key.padStart(2, "0")}:00`;
        case "paymentMethod":
          return tOrder(`checkout.payment.${key as OrderPaymentMethod}`);
        case "mode":
          return tOrder(`mode.${key as ApiOrderMode}.label`);
        default:
          return localize(name, locale) || key;
      }
    };

    const groupType = SALES_GROUP_COLUMN_TYPES[groupBy];

    return [
      {
        field: getSalesGroupField(groupBy),
        ...(tab !== "storeSales" && {
          filterOperators: {
            date: dateFilterOperators,
            number: numberFilterOperators,
            singleSelect: enumFilterOperators,
            string: stringFilterOperators,
          }[groupType],
        }),
        headerName: tReports(`groupBy.${groupBy}`),
        type: groupType,
        valueOptions: salesValueOptions[groupBy],
        valueGetter: (_value: unknown, row: SalesReportRow) => {
          switch (groupType) {
            case "date":
              return toStoreDate(row.key).toDate();
            case "number":
              return Number(row.key);
            case "singleSelect":
              return row.key;
            default:
              return groupLabel(row);
          }
        },
        valueFormatter: (_value, row: SalesReportRow) => groupLabel(row),
      },
      {
        field: "orders",
        filterOperators: numberFilterOperators,
        headerName: tReports("sales.orders"),
        type: "number",
      },
      ...(isItemGroup
        ? SALES_ITEM_FIELDS.map((field) => ({
            field,
            filterOperators: numberFilterOperators,
            headerName: tReports(`sales.${field}`),
            type: "number" as const,
          }))
        : []),
      ...SALES_MONEY_FIELDS.map((field) => ({
        field,
        filterOperators: numberFilterOperators,
        headerName: tReports(`sales.${field}`),
        type: "number" as const,
        valueFormatter: (value: number) => formatMoney(value, currency),
      })),
    ];
  }, [
    currency,
    dateFilterOperators,
    enumFilterOperators,
    format,
    formatMoney,
    groupBy,
    locale,
    numberFilterOperators,
    salesValueOptions,
    stringFilterOperators,
    tab,
    tOrder,
    tReports,
  ]);

  const inventoryColumns = useMemo<GridColDef[]>(
    () => [
      {
        field: "name",
        filterOperators: stringFilterOperators,
        headerName: tReports("inventory.ingredient"),
        valueGetter: (value: InventoryReportRow["name"]) =>
          localize(value, locale),
      },
      {
        field: "unitCode",
        filterOperators: enumFilterOperators,
        headerName: tReports("inventory.unit"),
        type: "singleSelect",
        valueOptions: enumOptions.unitCode,
      },
      ...INVENTORY_FIELDS.flatMap((field) => [
        {
          field,
          filterOperators: numberFilterOperators,
          headerName: tReports(`inventory.${field}`),
          type: "number" as const,
          valueGetter: (value: string) => Number(value),
          valueFormatter: (value: number) =>
            format.number(value, { maximumFractionDigits: 3 }),
        },
        ...(field === "wasted" && canViewWastedCost
          ? [
              {
                field: "wastedCost",
                filterOperators: numberFilterOperators,
                headerName: tReports("inventory.wastedCost"),
                type: "number" as const,
                renderCell: renderEmptyableCell,
                valueGetter: (value: InventoryReportRow["wastedCost"]) =>
                  value == null ? null : Number(value),
                valueFormatter: (value: number | null) =>
                  value === null ? "" : formatMoney(value, currency),
              },
            ]
          : []),
      ]),
    ],
    [
      canViewWastedCost,
      currency,
      enumFilterOperators,
      enumOptions.unitCode,
      format,
      formatMoney,
      locale,
      numberFilterOperators,
      stringFilterOperators,
      tReports,
    ],
  );

  const personnelColumns = useMemo<GridColDef[]>(
    () => [
      {
        field: "jobTitle",
        filterOperators: stringFilterOperators,
        headerName: tAttendance("jobTitle"),
        valueGetter: (value: PersonnelCostReportRow["jobTitle"]) =>
          value ?? tReports("personnel.noJobTitle"),
      },
      {
        field: "headcount",
        filterOperators: numberFilterOperators,
        headerName: tReports("personnel.headcount"),
        type: "number",
      },
      ...PERSONNEL_MONEY_FIELDS.map((field) => ({
        field,
        filterOperators: numberFilterOperators,
        headerName: tReports(`personnel.${PERSONNEL_MONEY_LABELS[field]}`),
        type: "number" as const,
        renderCell: renderEmptyableCell,
        valueGetter: (value: string | null) =>
          value === null ? null : fromCents(value),
        valueFormatter: (value: number | null) =>
          value === null ? "" : formatMoney(value, currency),
      })),
    ],
    [
      currency,
      formatMoney,
      numberFilterOperators,
      stringFilterOperators,
      tAttendance,
      tReports,
    ],
  );

  const staffMealColumns = useMemo<GridColDef[]>(
    () => [
      {
        field: "employeeName",
        filterOperators: stringFilterOperators,
        headerName: tReports("staffMeals.employeeName"),
      },
      ...STAFF_MEAL_SERVING_FIELDS.map((field) => ({
        field,
        filterOperators: numberFilterOperators,
        headerName: tReports(`staffMeals.${field}`),
        type: "number" as const,
      })),
      ...STAFF_MEAL_MONEY_FIELDS.map((field) => ({
        field,
        filterOperators: numberFilterOperators,
        headerName: tReports(`staffMeals.${field}`),
        type: "number" as const,
        valueFormatter: (value: number) => formatMoney(value, currency),
      })),
      {
        field: "unpricedServings",
        filterOperators: numberFilterOperators,
        headerName: tReports("staffMeals.unpricedServings"),
        type: "number",
      },
    ],
    [
      currency,
      formatMoney,
      numberFilterOperators,
      stringFilterOperators,
      tReports,
    ],
  );

  const breakEvenColumns = useMemo<GridColDef[]>(
    () => [
      {
        field: "name",
        filterOperators: stringFilterOperators,
        headerName: tReports("breakEven.item.name"),
      },
      {
        field: "quantity",
        filterOperators: numberFilterOperators,
        headerName: tReports("breakEven.item.quantity"),
        type: "number",
      },
      ...BREAK_EVEN_MONEY_FIELDS.map((field) => ({
        field,
        filterOperators: numberFilterOperators,
        headerName: tReports(`breakEven.item.${field}`),
        type: "number" as const,
        renderCell: renderEmptyableCell,
        valueFormatter: (value: number | null) =>
          value === null ? "" : formatMoney(value, currency),
      })),
      {
        field: "grossMarginRate",
        filterOperators: numberFilterOperators,
        headerName: tReports("breakEven.item.grossMarginRate"),
        type: "number",
        renderCell: renderEmptyableCell,
        valueFormatter: (value: BreakEvenItemRow["grossMarginRate"]) =>
          value === null ? "" : format.number(value, PERCENT_FORMAT),
      },
    ],
    [
      currency,
      format,
      formatMoney,
      numberFilterOperators,
      stringFilterOperators,
      tReports,
    ],
  );

  const menuEngineeringColumns = useMemo<GridColDef[]>(
    () => [
      {
        field: "name",
        filterOperators: stringFilterOperators,
        headerName: tReports("menuEngineering.item.name"),
      },
      {
        field: "category",
        filterOperators: enumFilterOperators,
        headerName: tReports("menuEngineering.item.category"),
        type: "singleSelect",
        valueOptions: menuEngineeringEnumOptions.category,
        renderCell: ({ row }: { row: MenuEngineeringRow }) =>
          row.category === null ? (
            <Typography color="textSecondary" component="span" variant="body2">
              {tReports(
                row.cost === null && row.quantity !== 0
                  ? "menuEngineering.unclassified.unpriced"
                  : "menuEngineering.unclassified.noNetQuantity",
              )}
            </Typography>
          ) : undefined,
      },
      {
        field: "quantity",
        filterOperators: numberFilterOperators,
        headerName: tReports("menuEngineering.item.quantity"),
        type: "number",
      },
      ...MENU_ENGINEERING_MONEY_FIELDS.map((field) => ({
        field,
        filterOperators: numberFilterOperators,
        headerName: tReports(`menuEngineering.item.${field}`),
        type: "number" as const,
        renderCell: renderEmptyableCell,
        valueFormatter: (value: number | null) =>
          value === null ? "" : formatMoney(value, currency),
      })),
      {
        field: "grossMarginRate",
        filterOperators: numberFilterOperators,
        headerName: tReports("menuEngineering.item.grossMarginRate"),
        type: "number",
        renderCell: renderEmptyableCell,
        valueFormatter: (value: MenuEngineeringRow["grossMarginRate"]) =>
          value === null ? "" : format.number(value, PERCENT_FORMAT),
      },
    ],
    [
      currency,
      enumFilterOperators,
      format,
      formatMoney,
      menuEngineeringEnumOptions.category,
      numberFilterOperators,
      stringFilterOperators,
      tReports,
    ],
  );

  const invoiceStores = invoices?.stores;
  const invoiceColumns = useMemo<GridColDef[]>(
    () => [
      ...getInvoiceStoreColumns(tReports("invoices.store"), invoiceStores),
      {
        field: "kind",
        headerName: tReports("invoices.anomaly.kind"),
        type: "singleSelect",
        valueOptions: invoiceAnomalyKindValues.map((value) => ({
          label: tReports(`invoices.kind.${value}`),
          value,
        })),
      },
      {
        field: "confirmationNumber",
        headerName: tReports("invoices.anomaly.confirmationNumber"),
        renderCell: ({
          row: { confirmationNumber, orderNumber, organizationSlug },
        }: GridRenderCellParams<InvoiceAnomaly>) => (
          <OrderLink
            confirmationNumber={confirmationNumber}
            orderNumber={orderNumber}
            organizationSlug={organizationSlug}
          />
        ),
        valueGetter: (
          value: InvoiceAnomaly["confirmationNumber"],
          { orderNumber }: InvoiceAnomaly,
        ) => value ?? orderNumber,
      },
      {
        field: "total",
        headerName: tReports("invoices.anomaly.total"),
        type: "number",
        valueFormatter: (value: number) => formatMoney(value, currency),
      },
      {
        field: "countedAt",
        headerName: tReports("invoices.anomaly.countedAt"),
        type: "dateTime",
        valueGetter: (value: string) => new Date(value),
        valueFormatter: (value: Date) => format.dateTime(value, "dateTime"),
      },
      {
        field: "invoiceStatus",
        headerName: tReports("invoices.anomaly.invoiceStatus"),
        type: "singleSelect",
        renderCell: renderEmptyableCell,
        valueOptions: invoiceStatusValues.map((value) => ({
          label: tOrders(`invoiceStatusValue.${value}`),
          value,
        })),
      },
      {
        field: "error",
        headerName: tReports("invoices.anomaly.error"),
        renderCell: renderEmptyableCell,
      },
    ],
    [currency, format, formatMoney, invoiceStores, tOrders, tReports],
  );

  const customersCurrency = customers?.currency ?? currency;
  const customerColumns = useMemo<GridColDef[]>(
    () => [
      ...(["name", "email"] as const).map((field) => ({
        field,
        filterOperators: stringFilterOperators,
        headerName: tReports(`customers.${field}`),
      })),
      ...(
        ["serial", "spending", "spendingRank", "visits", "visitsRank"] as const
      ).map((field) => ({
        field,
        filterOperators: numberFilterOperators,
        headerName: tReports(`customers.${field}`),
        type: "number" as const,
        ...(field === "serial" && { renderCell: renderEmptyableCell }),
        ...(field === "spending" && {
          valueFormatter: (value: number) =>
            formatMoney(value, customersCurrency),
        }),
      })),
    ],
    [
      customersCurrency,
      formatMoney,
      numberFilterOperators,
      stringFilterOperators,
      tReports,
    ],
  );

  const promotionColumns = useMemo<GridColDef[]>(
    () => [
      {
        field: "name",
        filterOperators: stringFilterOperators,
        headerName: tReports("promotions.name"),
      },
      ...PROMOTION_COUNT_FIELDS.map((field) => ({
        field,
        filterOperators: numberFilterOperators,
        headerName: tReports(`promotions.${field}`),
        type: "number" as const,
      })),
      {
        field: "discount",
        filterOperators: numberFilterOperators,
        headerName: tReports("promotions.discount"),
        type: "number",
        valueFormatter: (value: number) => formatMoney(value, currency),
      },
    ],
    [
      currency,
      formatMoney,
      numberFilterOperators,
      stringFilterOperators,
      tReports,
    ],
  );

  const error = {
    breakEven: breakEvenError,
    customers: customersError,
    inputInvoices: inputInvoicesError,
    inventory: inventoryError,
    invoices: invoicesError,
    menuEngineering: menuEngineeringError,
    personnel: personnelError,
    promotions: promotionsError,
    sales: salesError,
    staffMeals: staffMealsError,
    storeSales: storeSalesError,
  }[tab];
  const isValidating = {
    breakEven: isValidatingBreakEven,
    customers: isValidatingCustomers,
    inputInvoices: isValidatingInputInvoices,
    inventory: isValidatingInventory,
    invoices: isValidatingInvoices,
    menuEngineering: isValidatingMenuEngineering,
    personnel: isValidatingPersonnel,
    promotions: isValidatingPromotions,
    sales: isValidatingSales,
    staffMeals: isValidatingStaffMeals,
    storeSales: isValidatingStoreSales,
  }[tab];
  const retry: () => unknown = {
    breakEven: mutateBreakEven,
    customers: mutateCustomers,
    inputInvoices: mutateInputInvoices,
    inventory: mutateInventory,
    invoices: mutateInvoices,
    menuEngineering: mutateMenuEngineering,
    personnel: mutatePersonnel,
    promotions: mutatePromotions,
    sales: mutateSales,
    staffMeals: mutateStaffMeals,
    storeSales: mutateStoreSales,
  }[tab];

  if (error) return <ErrorAlert onRetry={() => retry()} />;

  const gridProps = {
    ...REPORT_DATA_GRID_PROPS,
    apiRef,
    filterMode: "server" as const,
    filterModel,
    loading: loading || isValidating,
    onFilterModelChange: handleFilterModelChange,
    onPaginationModelChange: handlePaginationModelChange,
    onSortModelChange: handleSortModelChange,
    pageSizeOptions: getPageSizeOptions(paginationModel.pageSize),
    paginationMode: "server" as const,
    paginationModel,
    sortingMode: "server" as const,
    sortModel,
  };

  const formatOptionalMoney = (value: number | null) =>
    value === null ? <EmptyCell /> : formatMoney(value, currency);

  if (tab === "customers")
    return (
      <DataGrid
        {...gridProps}
        columns={customerColumns}
        getRowId={({ userId }) => userId}
        rowCount={customers?.total ?? 0}
        rows={customers?.rows ?? []}
      />
    );

  if (tab === "inputInvoices")
    return (
      <InputInvoices
        currency={currency}
        gridProps={{
          ...REPORT_DATA_GRID_PROPS,
          loading: loading || isValidatingInputInvoices,
        }}
        missingApiRef={reconciliationApiRef}
        report={inputInvoices}
        rowsApiRef={apiRef}
      />
    );

  if (tab === "storeSales")
    return (
      <StoreSales
        currency={currency}
        gridProps={{
          ...REPORT_DATA_GRID_PROPS,
          loading: loading || isValidatingStoreSales,
        }}
        groupBy={groupBy}
        groupColumn={salesColumns[0]}
        metric={metric}
        report={storeSales}
        rowsApiRef={reconciliationApiRef}
        storesApiRef={apiRef}
      />
    );

  if (tab === "promotions")
    return (
      <>
        {promotions && (
          <SummaryStack>
            <TotalsStack direction="row">
              <Typography variant="subtitle2">
                {tReports("sales.total")}
              </Typography>
              {PROMOTION_COUNT_FIELDS.map((field) => (
                <Typography key={field} variant="body2">
                  {tReports(`promotions.${field}`)}{" "}
                  {format.number(promotions.totals[field])}
                </Typography>
              ))}
              <Typography variant="body2">
                {tReports("promotions.discount")}{" "}
                {formatMoney(promotions.totals.discount, currency)}
              </Typography>
            </TotalsStack>
            <Typography color="textSecondary" variant="body2">
              {tReports("promotions.note")}
            </Typography>
          </SummaryStack>
        )}
        <DataGrid
          {...gridProps}
          columns={promotionColumns}
          getRowId={({ promotionId }) => promotionId}
          rowCount={promotions?.total ?? 0}
          rows={promotions?.rows ?? []}
        />
        <OffPeakHours organizationSlug={organization.slug} />
      </>
    );

  if (tab === "invoices")
    return (
      <>
        {invoices && (
          <SummaryStack>
            {invoices.stores.length > 1 && (
              <Typography variant="body2">
                {tReports("invoices.stores", {
                  stores: format.list(invoices.stores.map(({ name }) => name)),
                })}
              </Typography>
            )}
            {INVOICE_SUMMARY.map((field) => {
              const totals = invoices[field];

              return (
                <TotalsStack direction="row" key={field}>
                  <Typography variant="subtitle2">
                    {tReports(`invoices.summary.${field}`)}
                  </Typography>
                  {"count" in totals && (
                    <Typography variant="body2">
                      {tReports("invoices.count", { count: totals.count })}
                    </Typography>
                  )}
                  <Typography variant="body2">
                    {tReports("invoices.amount")}{" "}
                    {formatMoney(totals.amount, currency)}
                  </Typography>
                  <Typography variant="body2">
                    {tReports("invoices.tax")}{" "}
                    {formatMoney(totals.tax, currency)}
                  </Typography>
                </TotalsStack>
              );
            })}
            <Typography color="textSecondary" variant="body2">
              {tReports("invoices.note")}
            </Typography>
            <Typography variant="subtitle2">
              {tReports("invoices.anomalies", {
                count: invoices.anomalies.length,
              })}
            </Typography>
          </SummaryStack>
        )}
        <DataGrid
          {...REPORT_DATA_GRID_PROPS}
          apiRef={apiRef}
          columns={invoiceColumns}
          getRowId={({ kind, orderId, refundId }) =>
            `${kind}-${refundId ?? orderId}`
          }
          loading={loading || isValidatingInvoices}
          rows={invoices?.anomalies ?? []}
        />
        {invoices && (
          <InvoiceReconciliation
            currency={currency}
            gridProps={{
              ...REPORT_DATA_GRID_PROPS,
              apiRef: reconciliationApiRef,
              loading: loading || isValidatingInvoices,
            }}
            reconciliation={invoices.reconciliation}
            stores={invoices.stores}
          />
        )}
      </>
    );

  if (tab === "menuEngineering")
    return (
      <>
        {menuEngineering && (
          <SummaryStack>
            <TotalsStack direction="row">
              {menuEngineeringCategoryValues.map((category) => (
                <Typography key={category} variant="subtitle2">
                  {tReports(`menuEngineering.category.${category}`)}{" "}
                  {format.number(menuEngineering.counts[category])}
                </Typography>
              ))}
            </TotalsStack>
            <TotalsStack direction="row">
              <Typography variant="body2">
                {tReports("menuEngineering.marginThreshold")}{" "}
                {menuEngineering.marginThreshold === null ? (
                  <EmptyCell />
                ) : (
                  formatMoney(menuEngineering.marginThreshold, currency)
                )}
              </Typography>
              <Typography variant="body2">
                {tReports("menuEngineering.popularityThreshold")}{" "}
                {menuEngineering.popularityThreshold === null ? (
                  <EmptyCell />
                ) : (
                  format.number(menuEngineering.popularityThreshold, {
                    maximumFractionDigits: 2,
                  })
                )}
              </Typography>
            </TotalsStack>
            {menuEngineering.counts.unpriced > 0 && (
              <Typography color="textSecondary" variant="body2">
                {tReports("menuEngineering.unpricedItems", {
                  count: menuEngineering.counts.unpriced,
                })}
              </Typography>
            )}
            <Typography color="textSecondary" variant="body2">
              {tReports("menuEngineering.note")}
            </Typography>
          </SummaryStack>
        )}
        <MenuEngineeringChart
          currency={currency}
          loading={loading || isValidatingMenuEngineering}
          report={menuEngineering}
        />
        <DataGrid
          {...gridProps}
          columns={menuEngineeringColumns}
          getRowId={({ menuItemId }) => menuItemId}
          rowCount={menuEngineering?.total ?? 0}
          rows={menuEngineering?.rows ?? []}
        />
      </>
    );

  if (tab === "breakEven")
    return (
      <>
        {breakEven && (
          <SummaryStack>
            <TotalsStack direction="row">
              <Typography variant="subtitle2">
                {tReports("breakEven.fixedCostTotal")}{" "}
                {formatMoney(breakEven.fixedCostTotal, currency)}
              </Typography>
              {breakEven.fixedCosts.map(
                ({ amount, category, effectiveFrom, inputTax }) => {
                  const cost = inputTax
                    ? tReports("breakEven.fixedCostWithTax", {
                        gross: formatMoney(amount, currency),
                        net: formatMoney(amount - inputTax, currency),
                      })
                    : formatMoney(amount, currency);

                  return (
                    <Typography key={category} variant="body2">
                      {tReports(`operatingCosts.category.options.${category}`)}{" "}
                      {effectiveFrom
                        ? tReports("breakEven.fixedCostSince", {
                            amount: cost,
                            effectiveFrom:
                              dayjs(effectiveFrom).format(monthFormat),
                          })
                        : cost}
                    </Typography>
                  );
                },
              )}
              <Typography variant="body2">
                {tReports(`breakEven.personnel.${breakEven.personnel.source}`)}{" "}
                {formatMoney(breakEven.personnel.amount, currency)}
              </Typography>
            </TotalsStack>
            <TotalsStack direction="row">
              {BREAK_EVEN_SALES_SUMMARY.map((field) => (
                <Typography key={field} variant="body2">
                  {tReports(`breakEven.summary.${field}`)}{" "}
                  {formatMoney(breakEven[field], currency)}
                </Typography>
              ))}
              {breakEven.platformFees > 0 && (
                <Typography variant="body2">
                  {tReports("breakEven.summary.platformFees")}{" "}
                  {formatMoney(breakEven.platformFees, currency)}
                </Typography>
              )}
            </TotalsStack>
            <TotalsStack direction="row">
              {BREAK_EVEN_PROFIT_SUMMARY.map((field) => (
                <Typography key={field} variant="body2">
                  {tReports(`breakEven.summary.${field}`)}{" "}
                  {formatMoney(breakEven[field], currency)}
                </Typography>
              ))}
            </TotalsStack>
            <TotalsStack direction="row">
              {BREAK_EVEN_RATE_SUMMARY.map((field) => (
                <Typography key={field} variant="body2">
                  {tReports(`breakEven.summary.${field}`)}{" "}
                  {breakEven[field] === null ? (
                    <EmptyCell />
                  ) : (
                    formatRate(breakEven[field])
                  )}
                </Typography>
              ))}
              {breakEven.costRateSource && (
                <Typography color="textSecondary" variant="body2">
                  {tReports(
                    `breakEven.costRateSource.${breakEven.costRateSource}`,
                    {
                      since: format.dateTime(
                        toStoreDate(breakEven.rateSince).toDate(),
                        "date",
                      ),
                      until: format.dateTime(
                        toStoreDate(breakEven.rateUntil).toDate(),
                        "date",
                      ),
                    },
                  )}
                </Typography>
              )}
            </TotalsStack>
            <TotalsStack direction="row">
              <Typography variant="body2">
                {tReports("breakEven.summary.openDays", {
                  open: breakEven.openDays,
                  remaining: breakEven.remainingOpenDays,
                })}
              </Typography>
              {BREAK_EVEN_TARGET_SUMMARY.filter(
                (field) =>
                  breakEven.targetProfit !== null ||
                  (field !== "targetRevenue" && field !== "dailyTargetRevenue"),
              ).map((field) => (
                <Typography key={field} variant="subtitle2">
                  {tReports(`breakEven.summary.${field}`)}{" "}
                  {formatOptionalMoney(breakEven[field])}
                </Typography>
              ))}
            </TotalsStack>
            {breakEven.targetPreTaxProfit !== null && (
              <Typography color="textSecondary" variant="body2">
                {tReports("breakEven.targetPreTaxProfit", {
                  amount: formatMoney(breakEven.targetPreTaxProfit, currency),
                })}
              </Typography>
            )}
            {breakEven.costRateSource === null && (
              <Alert severity="warning">
                {tReports("breakEven.noCostRate")}
              </Alert>
            )}
            {breakEven.fixedCostTotal === 0 && (
              <Alert severity="warning">
                {tReports("breakEven.noFixedCosts")}
              </Alert>
            )}
            {breakEven.costRateSource === "menu" && (
              <Alert severity="info">
                {tReports("breakEven.menuEstimate")}
              </Alert>
            )}
            {breakEven.costRateSource !== null &&
              breakEven.paymentFeeRate === null && (
                <Typography color="textSecondary" variant="body2">
                  {tReports("breakEven.noPaymentFeeRate")}
                </Typography>
              )}
            {breakEven.unknownFeeOrders > 0 && (
              <Typography color="textSecondary" variant="body2">
                {tReports("breakEven.unknownFeeOrders", {
                  count: breakEven.unknownFeeOrders,
                })}
              </Typography>
            )}
            {breakEven.unpricedItems > 0 && (
              <Typography color="textSecondary" variant="body2">
                {tReports("breakEven.unpricedItems", {
                  count: breakEven.unpricedItems,
                })}
              </Typography>
            )}
            {breakEven.personnel.scheduledEmployees > 0 && (
              <Typography color="textSecondary" variant="body2">
                {tReports("breakEven.scheduledEmployees", {
                  count: breakEven.personnel.scheduledEmployees,
                })}
              </Typography>
            )}
            {breakEven.personnel.unestimatedEmployees > 0 && (
              <Typography color="textSecondary" variant="body2">
                {tReports("breakEven.unestimatedEmployees", {
                  count: breakEven.personnel.unestimatedEmployees,
                })}
              </Typography>
            )}
            <Typography color="textSecondary" variant="body2">
              {tReports("breakEven.note")}
            </Typography>
          </SummaryStack>
        )}
        <DataGrid
          {...gridProps}
          columns={breakEvenColumns}
          getRowId={({ menuItemId }) => menuItemId}
          rowCount={breakEven?.total ?? 0}
          rows={breakEven?.rows ?? []}
        />
      </>
    );

  return tab === "sales" ? (
    <>
      {sales &&
        (["totals", "staffSales"] as const)
          .filter(
            (key) =>
              key === "totals" || sales[key].orders || sales[key].refunded,
          )
          .map((key) => (
            <TotalsStack direction="row" key={key}>
              <Typography variant="subtitle2">
                {tReports(
                  key === "totals" ? "sales.total" : "sales.staffSales",
                )}
              </Typography>
              <Typography variant="body2">
                {tReports("sales.orders")} {format.number(sales[key].orders)}
              </Typography>
              {SALES_MONEY_FIELDS.map((field) => (
                <Typography key={field} variant="body2">
                  {tReports(`sales.${field}`)}{" "}
                  {formatMoney(sales[key][field], currency)}
                </Typography>
              ))}
            </TotalsStack>
          ))}
      <DataGrid
        {...gridProps}
        columns={salesColumns}
        getRowId={({ key }) => key}
        rowCount={sales?.total ?? 0}
        rows={sales?.rows ?? []}
        slotProps={{
          ...REPORT_DATA_GRID_PROPS.slotProps,
          toolbar: {
            ...REPORT_DATA_GRID_PROPS.slotProps.toolbar,
            disableQuickFilter: !isItemGroupBy(groupBy),
          },
        }}
      />
    </>
  ) : tab === "personnel" ? (
    <>
      {personnel && (
        <>
          <TotalsStack direction="row">
            <Typography variant="subtitle2">
              {tReports("sales.total")}
            </Typography>
            <Typography variant="body2">
              {tReports("personnel.headcount")}{" "}
              {format.number(personnel.totals.headcount)}
            </Typography>
            {PERSONNEL_MONEY_FIELDS.map((field) => (
              <Typography key={field} variant="body2">
                {tReports(`personnel.${PERSONNEL_MONEY_LABELS[field]}`)}{" "}
                {personnel.totals[field] === null ? (
                  <EmptyCell />
                ) : (
                  formatMoney(fromCents(personnel.totals[field]), currency)
                )}
              </Typography>
            ))}
          </TotalsStack>
          {personnel.totals.missingEmployerInsurance > 0 && (
            <Typography color="textSecondary" variant="body2">
              {tReports("personnel.missingEmployerInsurance", {
                count: personnel.totals.missingEmployerInsurance,
              })}
            </Typography>
          )}
          {personnel.unpublishedEmployees > 0 && (
            <Typography color="textSecondary" variant="body2">
              {tReports("personnel.unpublished", {
                count: personnel.unpublishedEmployees,
              })}
            </Typography>
          )}
        </>
      )}
      <DataGrid
        {...gridProps}
        columns={personnelColumns}
        getRowId={({ jobTitle }) => jobTitle ?? ""}
        rowCount={personnel?.total ?? 0}
        rows={personnel?.rows ?? []}
      />
    </>
  ) : tab === "staffMeals" ? (
    <>
      {staffMeals && (
        <>
          <TotalsStack direction="row">
            <Typography variant="subtitle2">
              {tReports("sales.total")}
            </Typography>
            {STAFF_MEAL_SERVING_FIELDS.map((field) => (
              <Typography key={field} variant="body2">
                {tReports(`staffMeals.${field}`)}{" "}
                {format.number(staffMeals.totals[field])}
              </Typography>
            ))}
            {STAFF_MEAL_MONEY_FIELDS.map((field) => (
              <Typography key={field} variant="body2">
                {tReports(`staffMeals.${field}`)}{" "}
                {formatMoney(staffMeals.totals[field], currency)}
              </Typography>
            ))}
          </TotalsStack>
          {staffMeals.totals.unpricedServings > 0 && (
            <Typography color="textSecondary" variant="body2">
              {tReports("staffMeals.unpriced", {
                count: staffMeals.totals.unpricedServings,
              })}
            </Typography>
          )}
          <Typography color="textSecondary" variant="body2">
            {tReports("staffMeals.limit", {
              amount: formatMoney(staffMeals.monthlyLimit, currency),
            })}
          </Typography>
        </>
      )}
      <DataGrid
        {...gridProps}
        columns={staffMealColumns}
        getRowId={({ employeeId }) => employeeId}
        rowCount={staffMeals?.total ?? 0}
        rows={staffMeals?.rows ?? []}
      />
    </>
  ) : (
    <>
      {!!inventory?.wasteByReason.length && (
        <TotalsStack direction="row">
          <Typography variant="subtitle2">
            {tReports("inventory.wasted")}
          </Typography>
          {inventory.wasteByReason.map(({ cost, occurrences, reason }) => (
            <Typography key={reason} variant="body2">
              {tInventory(`transactions.wasteReason.options.${reason}`)}{" "}
              {tReports("inventory.occurrences", { count: occurrences })}
              {cost !== undefined && (
                <>
                  {" "}
                  {tReports("inventory.wastedCost")}{" "}
                  {cost === null ? (
                    <EmptyCell />
                  ) : (
                    formatMoney(Number(cost), currency)
                  )}
                </>
              )}
            </Typography>
          ))}
        </TotalsStack>
      )}
      <DataGrid
        {...gridProps}
        columns={inventoryColumns}
        getRowId={({ ingredientId }) => ingredientId}
        rowCount={inventory?.total ?? 0}
        rows={inventory?.rows ?? []}
      />
    </>
  );
};

interface ReportsProps extends Partial<ReportGridState> {
  canManageOperatingCosts: boolean;
  canViewBrandCustomers: boolean;
  canViewBreakEven: boolean;
  canViewCustomers: boolean;
  canViewInventory: boolean;
  canViewPersonnel: boolean;
  canViewSales: boolean;
  canViewStoreSales: boolean;
  canViewWastedCost: boolean;
  loading?: boolean;
  organization: Organization;
  view: ReportView;
}

const Reports = ({
  canManageOperatingCosts,
  canViewBrandCustomers,
  canViewBreakEven,
  canViewCustomers,
  canViewInventory,
  canViewPersonnel,
  canViewSales,
  canViewStoreSales,
  canViewWastedCost,
  loading = false,
  organization,
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
  view: initialView,
  ...initialGrid
}: ReportsProps) => {
  const [view, setView] = useState<ReportView>(initialView);
  const [isMonthPicked, setIsMonthPicked] = useState(false);
  const [loadingPdf, setLoadingPdf] = useState(false);
  const [grid, setGrid] = useState<ReportGridState>({
    ...initialGrid,
    page,
    pageSize,
  });

  const {
    customerPeriod,
    groupBy,
    metric,
    month,
    period,
    scope,
    since,
    tab,
    targetProfit,
    until,
  } = view;

  const { download, downloading } = useCsvDownload();

  const navItem = useRoutes();

  const locale = useLocale();

  const monthFormat = useMonthFormat();

  const invoicePeriods = getInvoicePeriods();

  const searchParams = useSearchParams();

  const tCommon = useTranslations("common");
  const tReports = useTranslations("reports");

  const updateQuery = useUpdateQuery();

  const reportPath = getReportPath(organization.slug, view);
  const query = getReportQuery(view);

  const updateView = (changes: Partial<ReportView>) => {
    setView((previous) => ({ ...previous, ...changes }));
    setGrid({
      page: 1,
      pageSize: Number(searchParams.get("pageSize")) || pageSize,
    });
    updateQuery({ ...changes, ...RESET_GRID_QUERY });
  };

  const handleSinceChange = (
    value: Dayjs | null,
    { validationError }: PickerChangeHandlerContext<unknown>,
  ) => {
    if (validationError || !value?.isValid()) return;

    const nextSince = value.format(DATE_FORMAT);

    updateView({
      since: nextSince,
      ...(!isValidRange(nextSince, until) && { until: nextSince }),
    });
  };

  const handleUntilChange = (
    value: Dayjs | null,
    { validationError }: PickerChangeHandlerContext<unknown>,
  ) => {
    if (validationError || !value?.isValid()) return;

    updateView({ until: value.format(DATE_FORMAT) });
  };

  const handleExport = () =>
    download(
      `${reportPath}/export.csv?${query}`,
      getExportFileName(
        isStoreSales
          ? undefined
          : isBrandCustomers
            ? tReports("customers.scope.brand")
            : organization.name,
        tReports("label"),
        tReports(`tabs.${tab}`),
        isCustomers && customerPeriod === "all"
          ? tReports("customers.period.all")
          : isInvoicePeriod
            ? getExportDateRange(
                getInvoicePeriodMonths(period).map((date) =>
                  date.format(MONTH_FORMAT),
                ),
              )
            : isMonthly
              ? month
              : getExportDateRange([since, until]),
      ),
    );

  const handleDownloadRoster = async () => {
    try {
      setLoadingPdf(true);

      const url = URL.createObjectURL(
        await fetchFile(`${reportPath}/pdf?${query}`, {
          fallbackMessage: tCommon("error.title"),
          locale,
        }),
      );

      saveFile(
        url,
        `${getExportFileName(
          organization.name,
          tReports("staffMeals.rosterFileName"),
          month,
        )}.pdf`,
      );
      URL.revokeObjectURL(url);
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    } finally {
      setLoadingPdf(false);
    }
  };

  const isSales = tab === "sales";
  const isStoreSales = tab === "storeSales";
  const isBreakEven = tab === "breakEven";
  const isInvoicePeriod = isInvoicePeriodTab(tab);
  const isCustomers = tab === "customers";
  const isBrandCustomers = isCustomers && scope === "brand";
  const isStaffMeals = tab === "staffMeals";
  const isMonthly =
    tab === "personnel" ||
    isStaffMeals ||
    isBreakEven ||
    (isCustomers && customerPeriod === "month");
  const startDate = toStoreDate(since);

  return (
    <>
      <Tabs
        aria-label={tReports("label")}
        onChange={(_, value: ReportTab) =>
          updateView({
            tab: value,
            ...(!isMonthPicked &&
              (value === "personnel" ||
                value === "staffMeals" ||
                value === "breakEven" ||
                value === "customers") && {
                month: getDefaultReportMonth(value),
              }),
          })
        }
        scrollButtons="auto"
        value={tab}
        variant="scrollable"
      >
        {canViewSales && <Tab label={tReports("tabs.sales")} value="sales" />}
        {canViewStoreSales && (
          <Tab label={tReports("tabs.storeSales")} value="storeSales" />
        )}
        {canViewSales && (
          <Tab label={tReports("tabs.promotions")} value="promotions" />
        )}
        {canViewInventory && (
          <Tab label={tReports("tabs.inventory")} value="inventory" />
        )}
        {canViewPersonnel && (
          <Tab label={tReports("tabs.personnel")} value="personnel" />
        )}
        {canViewPersonnel && (
          <Tab label={tReports("tabs.staffMeals")} value="staffMeals" />
        )}
        {canViewBreakEven && (
          <Tab label={tReports("tabs.breakEven")} value="breakEven" />
        )}
        {canViewBreakEven && (
          <Tab label={tReports("tabs.invoices")} value="invoices" />
        )}
        {canViewWastedCost && (
          <Tab label={tReports("tabs.inputInvoices")} value="inputInvoices" />
        )}
        {canViewBreakEven && (
          <Tab
            label={tReports("tabs.menuEngineering")}
            value="menuEngineering"
          />
        )}
        {canViewCustomers && (
          <Tab label={tReports("tabs.customers")} value="customers" />
        )}
      </Tabs>
      <ToolbarStack direction="row">
        {isCustomers && canViewBrandCustomers && (
          <GroupByTextField
            disabled={loading}
            label={tReports("customers.scope.label")}
            onChange={({ target }) =>
              updateView({ scope: target.value as CustomerReportScope })
            }
            select
            value={scope}
          >
            {leaderboardScopeValues.map((value) => (
              <MenuItem key={value} value={value}>
                {tReports(`customers.scope.${value}`)}
              </MenuItem>
            ))}
          </GroupByTextField>
        )}
        {isCustomers && (
          <GroupByTextField
            disabled={loading}
            label={tReports("customers.period.label")}
            onChange={({ target }) =>
              updateView({
                customerPeriod: target.value as ReportView["customerPeriod"],
              })
            }
            select
            value={customerPeriod}
          >
            {CUSTOMER_REPORT_PERIODS.map((value) => (
              <MenuItem key={value} value={value}>
                {tReports(`customers.period.${value}`)}
              </MenuItem>
            ))}
          </GroupByTextField>
        )}
        {isInvoicePeriod ? (
          <GroupByTextField
            disabled={loading}
            label={tReports("invoices.period")}
            onChange={({ target }) => updateView({ period: target.value })}
            select
            value={period}
          >
            {invoicePeriods.map((value) => (
              <MenuItem key={value} value={value}>
                {getInvoicePeriodMonths(value)
                  .map((date) => date.format(monthFormat))
                  .join(" – ")}
              </MenuItem>
            ))}
          </GroupByTextField>
        ) : isMonthly ? (
          <DatePicker
            disabled={loading}
            disableFuture
            format={monthFormat}
            label={tReports(
              isBreakEven
                ? "breakEven.month"
                : isCustomers
                  ? "customers.month"
                  : isStaffMeals
                    ? "staffMeals.month"
                    : "personnel.month",
            )}
            minDate={toStoreDate("2000-01-01")}
            onChange={(value, { validationError }) => {
              if (!validationError && value?.isValid()) {
                setIsMonthPicked(true);
                updateView({ month: value.format(MONTH_FORMAT) });
              }
            }}
            timezone={STORE_TIMEZONE}
            value={toStoreDate(`${month}-01`)}
            views={["year", "month"]}
          />
        ) : isCustomers ? null : (
          <>
            <DatePicker
              disabled={loading}
              disableFuture
              label={tReports("since")}
              onChange={handleSinceChange}
              timezone={STORE_TIMEZONE}
              value={startDate}
            />
            <DatePicker
              disabled={loading}
              disableFuture
              label={tReports("until")}
              maxDate={startDate.add(MAX_RANGE_DAYS - 1, "day")}
              minDate={startDate}
              onChange={handleUntilChange}
              timezone={STORE_TIMEZONE}
              value={toStoreDate(until)}
            />
            {DATE_SHORTCUTS.map((shortcut) => {
              const range = getShortcutRange(shortcut);
              const selected = range.since === since && range.until === until;

              return (
                <Chip
                  color={selected ? "primary" : "default"}
                  disabled={loading}
                  key={shortcut}
                  label={tReports(`dateShortcuts.${shortcut}`)}
                  onClick={() => updateView(range)}
                  variant={selected ? "filled" : "outlined"}
                />
              );
            })}
          </>
        )}
        {(isSales || isStoreSales) && (
          <GroupByTextField
            disabled={loading}
            label={tReports("groupBy.label")}
            onChange={({ target }) => {
              const nextGroupBy = target.value as SalesReportGroupBy;

              updateView({
                groupBy: nextGroupBy,
                ...(isStoreSales && {
                  metric: resolveStoreSalesMetric(metric, nextGroupBy),
                }),
              });
            }}
            select
            value={groupBy}
          >
            {salesReportGroupByValues.map((value) => (
              <MenuItem key={value} value={value}>
                {tReports(`groupBy.${value}`)}
              </MenuItem>
            ))}
          </GroupByTextField>
        )}
        {isStoreSales && (
          <GroupByTextField
            disabled={loading}
            label={tReports("storeSales.metric")}
            onChange={({ target }) =>
              updateView({ metric: target.value as StoreSalesMetric })
            }
            select
            value={metric}
          >
            {getStoreSalesMetrics(groupBy).map((value) => (
              <MenuItem key={value} value={value}>
                {tReports(`sales.${value}`)}
              </MenuItem>
            ))}
          </GroupByTextField>
        )}
        {isBreakEven && (
          <>
            <NumericFormat
              allowNegative={false}
              customInput={TextField}
              decimalScale={2}
              defaultValue={targetProfit}
              disabled={loading}
              isAllowed={({ floatValue }) =>
                floatValue === undefined || floatValue <= 9999999999.99
              }
              key={targetProfit}
              label={tReports("breakEven.targetProfit")}
              onBlur={({ target }) => {
                const digits = target.value.replaceAll(",", "");
                const value = /\d/.test(digits) ? String(Number(digits)) : "";

                if (value !== targetProfit) updateView({ targetProfit: value });
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter")
                  (event.target as HTMLInputElement).blur();
              }}
              thousandSeparator=","
              valueIsNumericString
            />
            {canManageOperatingCosts && (
              <Button
                disabled={loading}
                href={navItem("/reports/operating-costs").to}
                startIcon={<Settings />}
                variant="outlined"
              >
                {tReports("operatingCosts.manage")}
              </Button>
            )}
          </>
        )}
        {isCustomers && (
          <>
            <Button
              disabled={loading}
              href={navItem("/reports/customer-milestones").to}
              startIcon={<EmojiEvents />}
              variant="outlined"
            >
              {tReports("customerMilestones.label")}
            </Button>
            <Button
              disabled={loading}
              href={navItem("/reports/customer-rewards").to}
              startIcon={<CardGiftcard />}
              variant="outlined"
            >
              {tReports("customerRewards.label")}
            </Button>
            <Button
              disabled={loading}
              href={navItem("/reports/referrals").to}
              startIcon={<Diversity3 />}
              variant="outlined"
            >
              {tReports("referrals.label")}
            </Button>
            <Button
              disabled={loading}
              href={navItem("/reports/partners").to}
              startIcon={<Handshake />}
              variant="outlined"
            >
              {tReports("partners.label")}
            </Button>
          </>
        )}
        {isStaffMeals && (
          <Button
            disabled={loading}
            loading={loadingPdf}
            onClick={handleDownloadRoster}
            startIcon={<PictureAsPdf />}
            variant="outlined"
          >
            {tReports("staffMeals.downloadRoster")}
          </Button>
        )}
        <Button
          disabled={loading}
          loading={downloading}
          onClick={handleExport}
          startIcon={<Download />}
          variant="contained"
        >
          {tReports("export")}
        </Button>
      </ToolbarStack>
      <ReportTable
        {...grid}
        canViewWastedCost={canViewWastedCost}
        key={[
          tab,
          since,
          until,
          groupBy,
          month,
          period,
          targetProfit,
          customerPeriod,
          scope,
        ].join()}
        loading={loading}
        organization={organization}
        view={view}
      />
    </>
  );
};

export default Reports;
