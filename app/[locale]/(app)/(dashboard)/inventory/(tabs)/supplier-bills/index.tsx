"use client";

import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useCallback, useMemo } from "react";
import useSWR from "swr";

import PaySupplierBillDialog from "./PaySupplierBillDialog";
import { PAY_SUPPLIER_BILL_FORM_ID } from "./PaySupplierBillDialog/definitions";
import SupplierBillDialog from "./SupplierBillDialog";
import { SUPPLIER_BILL_FORM_ID } from "./SupplierBillDialog/definitions";

import { getInvoicePeriodMonths } from "@/app/[locale]/(app)/(dashboard)/reports/definitions";

import DataGrid from "@/components/DataGrid";
import EmptyCell, { renderEmptyableCell } from "@/components/EmptyCell";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";
import { SUPPLIER_BILL_STATUS_COLORS } from "@/constants/inventory";
import { DEFAULT_PAGE_SIZE, getPageSizeOptions } from "@/constants/pagination";

import { useDataGridQueryState } from "@/hooks/useDataGridQueryState";
import {
  useBooleanFilterOperators,
  useDateFilterOperators,
  useEnumFilterOperators,
  useNumberFilterOperators,
  useStringFilterOperators,
} from "@/hooks/useFilterOperators";
import { useFormatMoney } from "@/hooks/useFormatMoney";
import { useMonthFormat } from "@/hooks/useMonthFormat";

import { Add, Delete, Edit, Paid, Undo } from "@mui/icons-material";
import {
  Button,
  Chip,
  DialogContentText,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";
import { useGridApiRef } from "@mui/x-data-grid";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { FilterOperator, SortDirection } from "@/types/dataGrid";
import type {
  Supplier,
  SupplierBill,
  SupplierBillFilterField,
  SupplierBillListResponse,
  SupplierBillSortField,
  SupplierBillSummary,
  SupplierPayable,
  SupplierPayablesResponse,
} from "@/types/inventory";
import type { Organization } from "@/types/organizations";

import { getDataGridSearchParams } from "@/utils/dataGrid";
import { getSupplierBillEnumOptions } from "@/utils/enumOptions";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

const ActionsStack = styled(Stack)(({ theme }) => ({
  height: "100%",
  alignItems: "center",
  gap: theme.spacing(1),
}));

const ToolbarStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(2),
}));

const TotalsStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  columnGap: theme.spacing(3),
  rowGap: theme.spacing(0.5),
}));

interface SupplierBillsProps {
  canSettle?: boolean;
  filterField?: SupplierBillFilterField;
  filterOperator?: FilterOperator;
  filterValue?: string;
  loading?: boolean;
  organization?: Organization;
  page?: number;
  pageSize?: number;
  payables?: SupplierPayablesResponse;
  quickFilterValue?: string;
  rowCount?: number;
  rows?: SupplierBillSummary[];
  sortBy?: SupplierBillSortField;
  sortDirection?: SortDirection;
}

const SupplierBills = ({
  canSettle = false,
  filterField,
  filterOperator,
  filterValue,
  loading = false,
  organization,
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
  payables: initialPayables,
  quickFilterValue,
  rowCount: initialRowCount = 0,
  rows: initialRows = [],
  sortBy,
  sortDirection,
}: SupplierBillsProps) => {
  const organizationSlug = organization?.slug ?? "";
  const currency = organization?.currency ?? "";
  const path = `/api/organizations/${organizationSlug}/inventory/supplier-bills`;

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

  const { setDialog } = useDialogStore((state) => state);

  const booleanFilterOperators = useBooleanFilterOperators();
  const dateFilterOperators = useDateFilterOperators();
  const enumFilterOperators = useEnumFilterOperators();
  const numberFilterOperators = useNumberFilterOperators();
  const stringFilterOperators = useStringFilterOperators();

  const format = useFormatter();

  const formatMoney = useFormatMoney();

  const monthFormat = useMonthFormat();

  const apiRef = useGridApiRef();
  const payablesApiRef = useGridApiRef();

  const tCommon = useTranslations("common");
  const tInventory = useTranslations("inventory");

  const enumOptions = useMemo(
    () => getSupplierBillEnumOptions(tInventory),
    [tInventory],
  );

  const {
    data: { data: rows, total: rowCount } = {
      data: initialRows,
      total: initialRowCount,
    },
    isValidating,
    mutate: mutateBills,
  } = useSWR(
    !loading && [
      path,
      filterModel.items[0]?.field,
      filterModel.items[0]?.operator,
      filterModel.items[0]?.value,
      filterModel.quickFilterValues,
      paginationModel.page,
      paginationModel.pageSize,
      sortModel,
    ],
    async () =>
      fetcher<SupplierBillListResponse>(
        `${path}?${getDataGridSearchParams(paginationModel, filterModel, sortModel, enumOptions)}`,
      ),
    {
      fallbackData: { data: initialRows, total: initialRowCount },
      keepPreviousData: true,
      onSuccess: () => {
        setTimeout(() => {
          apiRef.current?.autosizeColumns(autosizeOptions);
        }, 0);
      },
    },
  );

  const {
    data: payables,
    isValidating: isValidatingPayables,
    mutate: mutatePayables,
  } = useSWR(
    !loading && `${path}/payables`,
    (url: string) => fetcher<SupplierPayablesResponse>(url),
    {
      fallbackData: initialPayables,
      onSuccess: () => {
        setTimeout(() => {
          payablesApiRef.current?.autosizeColumns(autosizeOptions);
        }, 0);
      },
    },
  );

  const mutate = useCallback(() => {
    void mutateBills();
    void mutatePayables();
  }, [mutateBills, mutatePayables]);

  const handleCreate = useCallback(
    (supplier?: Pick<Supplier, "id" | "name">) =>
      setDialog({
        content: (
          <SupplierBillDialog
            currency={currency}
            mutate={mutate}
            organizationSlug={organizationSlug}
            supplier={supplier}
          />
        ),
        formId: SUPPLIER_BILL_FORM_ID,
        open: true,
        title: tInventory("supplierBills.actions.create.title"),
      }),
    [currency, mutate, organizationSlug, setDialog, tInventory],
  );

  const handleUpdate = useCallback(
    async ({ id }: SupplierBillSummary) => {
      try {
        const supplierBill = await fetcher<SupplierBill>(`${path}/${id}`);

        setDialog({
          content: (
            <SupplierBillDialog
              currency={supplierBill.priceCurrency}
              mutate={mutate}
              organizationSlug={organizationSlug}
              supplierBill={supplierBill}
            />
          ),
          formId: SUPPLIER_BILL_FORM_ID,
          open: true,
          title: tInventory("supplierBills.actions.update.title"),
        });
      } catch (error) {
        enqueueSnackbar(getErrorMessage(error), { variant: "error" });
      }
    },
    [mutate, organizationSlug, path, setDialog, tInventory],
  );

  const handlePay = useCallback(
    (supplierBill: SupplierBillSummary) =>
      setDialog({
        content: (
          <PaySupplierBillDialog
            mutate={mutate}
            organizationSlug={organizationSlug}
            supplierBill={supplierBill}
          />
        ),
        formId: PAY_SUPPLIER_BILL_FORM_ID,
        open: true,
        title: tInventory("supplierBills.actions.pay.title"),
      }),
    [mutate, organizationSlug, setDialog, tInventory],
  );

  const handleConfirm = useCallback(
    (action: "delete" | "unpay", { id, supplierName }: SupplierBillSummary) =>
      setDialog({
        content: (
          <DialogContentText>
            {tInventory.rich(`supplierBills.actions.${action}.confirm`, {
              bold: (chunks) => <strong>{chunks}</strong>,
              name: supplierName,
            })}
          </DialogContentText>
        ),
        onConfirm: async () => {
          try {
            await (action === "delete"
              ? fetcher(`${path}/${id}`, { method: "DELETE" })
              : fetcher(`${path}/${id}/unpay`, { method: "POST" }));

            enqueueSnackbar(
              tInventory(`supplierBills.actions.${action}.success`),
              { variant: "success" },
            );
          } catch (error) {
            enqueueSnackbar(getErrorMessage(error), { variant: "error" });
          }

          mutate();
        },
        open: true,
        title: tInventory(`supplierBills.actions.${action}.title`),
      }),
    [mutate, path, setDialog, tInventory],
  );

  const payableColumns = useMemo<GridColDef[]>(() => {
    const money = (value: number | null) =>
      value === null
        ? tInventory("receipts.totalCost.unavailable")
        : formatMoney(value, currency, { maximumFractionDigits: 2 });

    return [
      ...(canSettle
        ? [
            {
              field: "actions",
              headerName: tInventory("supplierBills.actions.label"),
              renderCell: ({
                row: { supplierId, supplierName },
              }: GridRenderCellParams<SupplierPayable>) => (
                <ActionsStack direction="row">
                  <Tooltip
                    title={tInventory("supplierBills.actions.create.title")}
                  >
                    <IconButton
                      onClick={() =>
                        handleCreate({ id: supplierId, name: supplierName })
                      }
                      size="small"
                    >
                      <Add fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </ActionsStack>
              ),
              resizable: false,
            },
          ]
        : []),
      {
        field: "supplierName",
        headerName: tInventory("supplierBills.supplierName.label"),
      },
      {
        field: "unpaidAmount",
        headerName: tInventory("supplierBills.payables.unpaidAmount"),
        type: "number",
        valueFormatter: money,
      },
      {
        field: "nextDueOn",
        headerName: tInventory("supplierBills.payables.nextDueOn"),
        renderCell: renderEmptyableCell,
        valueFormatter: (value: SupplierPayable["nextDueOn"]) =>
          value ? format.dateTime(new Date(value), "date") : "",
      },
      {
        field: "overdueAmount",
        headerName: tInventory("supplierBills.payables.overdueAmount"),
        renderCell: ({ value }: GridRenderCellParams<SupplierPayable>) =>
          value > 0 ? (
            <Typography color="error" component="span" variant="body2">
              {money(value)}
            </Typography>
          ) : (
            money(value)
          ),
        type: "number",
      },
      {
        field: "unbilledReceiptCount",
        headerName: tInventory("supplierBills.payables.unbilledReceiptCount"),
        type: "number",
      },
      {
        field: "unbilledCost",
        headerName: tInventory("supplierBills.payables.unbilledCost"),
        type: "number",
        valueFormatter: money,
      },
    ];
  }, [canSettle, currency, format, formatMoney, handleCreate, tInventory]);

  const columns = useMemo<GridColDef[]>(() => {
    const formatDate = (value: string | null) =>
      value ? format.dateTime(new Date(value), "date") : "";
    const formatAmount = (value: string, row: SupplierBillSummary) =>
      formatMoney(Number(value), row.priceCurrency, {
        maximumFractionDigits: 2,
      });

    return [
      ...(canSettle
        ? [
            {
              disableColumnMenu: true,
              disableExport: true,
              field: "actions",
              filterable: false,
              headerName: tInventory("supplierBills.actions.label"),
              renderCell: ({
                row,
              }: GridRenderCellParams<SupplierBillSummary>) => (
                <ActionsStack direction="row">
                  {row.paidOn ? (
                    <Tooltip
                      title={tInventory("supplierBills.actions.unpay.title")}
                    >
                      <IconButton
                        onClick={() => handleConfirm("unpay", row)}
                        size="small"
                      >
                        <Undo fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  ) : (
                    <Tooltip
                      title={tInventory("supplierBills.actions.pay.title")}
                    >
                      <IconButton
                        color="primary"
                        onClick={() => handlePay(row)}
                        size="small"
                      >
                        <Paid fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  )}
                  <Tooltip
                    title={tInventory("supplierBills.actions.update.title")}
                  >
                    <IconButton onClick={() => handleUpdate(row)} size="small">
                      <Edit fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <Tooltip
                    title={tInventory("supplierBills.actions.delete.title")}
                  >
                    <IconButton
                      color="error"
                      onClick={() => handleConfirm("delete", row)}
                      size="small"
                    >
                      <Delete fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </ActionsStack>
              ),
              resizable: false,
              sortable: false,
            },
          ]
        : []),
      {
        field: "status",
        filterOperators: enumFilterOperators,
        headerName: tInventory("supplierBills.status.label"),
        renderCell: ({ row }: GridRenderCellParams<SupplierBillSummary>) => (
          <Chip
            color={SUPPLIER_BILL_STATUS_COLORS[row.status]}
            label={tInventory(`supplierBills.status.options.${row.status}`)}
            size="small"
          />
        ),
        type: "singleSelect",
        valueOptions: enumOptions.status,
      },
      {
        field: "supplierName",
        filterOperators: stringFilterOperators,
        headerName: tInventory("supplierBills.supplierName.label"),
      },
      {
        field: "dueOn",
        filterOperators: dateFilterOperators,
        headerName: tInventory("supplierBills.dueOn.label"),
        valueFormatter: formatDate,
      },
      {
        field: "totalAmount",
        filterOperators: numberFilterOperators,
        headerName: tInventory("supplierBills.totalAmount.label"),
        type: "number",
        valueFormatter: formatAmount,
      },
      {
        field: "receiptsTotalCost",
        filterable: false,
        headerName: tInventory("supplierBills.receiptsTotalCost.label"),
        renderCell: ({ row }: GridRenderCellParams<SupplierBillSummary>) =>
          row.receiptsTotalCost === null ? (
            <EmptyCell />
          ) : row.amountDiffers ? (
            <Chip
              color="warning"
              label={formatAmount(row.receiptsTotalCost, row)}
              size="small"
              variant="outlined"
            />
          ) : (
            formatAmount(row.receiptsTotalCost, row)
          ),
        sortable: false,
        type: "number",
      },
      {
        field: "invoiceNumber",
        filterOperators: stringFilterOperators,
        headerName: tInventory("supplierBills.invoiceNumber.label"),
        renderCell: ({ row }: GridRenderCellParams<SupplierBillSummary>) =>
          row.invoiceNumber ?? <EmptyCell />,
      },
      {
        field: "invoiceMissing",
        filterOperators: booleanFilterOperators,
        headerName: tInventory("receipts.invoiceMissing.label"),
        renderCell: ({ value }: GridRenderCellParams<SupplierBillSummary>) =>
          value ? (
            <Chip
              color="warning"
              label={tInventory("receipts.invoiceMissing.yes")}
              size="small"
              variant="outlined"
            />
          ) : (
            <EmptyCell />
          ),
        type: "boolean",
      },
      {
        field: "invoiceDate",
        filterOperators: dateFilterOperators,
        headerName: tInventory("supplierBills.invoiceDate.label"),
        renderCell: renderEmptyableCell,
        valueFormatter: formatDate,
      },
      {
        field: "filingPeriod",
        filterOperators: stringFilterOperators,
        headerName: tInventory("supplierBills.filingPeriod.label"),
        renderCell: renderEmptyableCell,
        valueFormatter: (value: SupplierBillSummary["filingPeriod"]) =>
          value
            ? getInvoicePeriodMonths(value)
                .map((date) => date.format(monthFormat))
                .join(" – ")
            : "",
      },
      {
        field: "inputTaxDeductible",
        filterOperators: booleanFilterOperators,
        headerName: tInventory("supplierBills.inputTaxDeductible.column"),
        type: "boolean",
      },
      ...(["untaxedAmount", "taxAmount"] as const).map((field) => ({
        field,
        filterOperators: numberFilterOperators,
        headerName: tInventory(`supplierBills.${field}.label`),
        type: "number" as const,
        valueFormatter: formatAmount,
      })),
      {
        field: "paidOn",
        filterOperators: dateFilterOperators,
        headerName: tInventory("supplierBills.paidOn.label"),
        renderCell: renderEmptyableCell,
        valueFormatter: formatDate,
      },
      {
        field: "paymentMethod",
        filterOperators: enumFilterOperators,
        headerName: tInventory("supplierBills.paymentMethod.label"),
        renderCell: renderEmptyableCell,
        type: "singleSelect",
        valueOptions: enumOptions.paymentMethod,
      },
      {
        field: "receiptCount",
        filterable: false,
        headerName: tInventory("supplierBills.receiptCount.label"),
        sortable: false,
        type: "number",
      },
      {
        field: "note",
        filterOperators: stringFilterOperators,
        headerName: `${tInventory("supplierBills.note.label")} ${tCommon("optional")}`,
        maxWidth: 320,
        renderCell: renderEmptyableCell,
      },
      {
        field: "createdByName",
        filterable: false,
        headerName: tInventory("supplierBills.createdByName.label"),
        sortable: false,
        valueGetter: (value: SupplierBillSummary["createdByName"]) =>
          value ?? tCommon("deletedAccount"),
      },
      {
        field: "createdAt",
        filterOperators: dateFilterOperators,
        headerName: tInventory("createdAt"),
        valueFormatter: (value: string) =>
          format.dateTime(new Date(value), "short"),
      },
    ];
  }, [
    booleanFilterOperators,
    canSettle,
    dateFilterOperators,
    enumFilterOperators,
    enumOptions,
    format,
    formatMoney,
    handleConfirm,
    handlePay,
    handleUpdate,
    monthFormat,
    numberFilterOperators,
    stringFilterOperators,
    tCommon,
    tInventory,
  ]);

  return (
    <>
      {canSettle && (
        <ToolbarStack direction="row">
          <Button
            onClick={() => handleCreate()}
            size="small"
            startIcon={<Add />}
            variant="contained"
          >
            {tInventory("supplierBills.actions.create.title")}
          </Button>
        </ToolbarStack>
      )}
      {payables && (
        <TotalsStack direction="row">
          {(["unpaidAmount", "overdueAmount"] as const).map((field) => (
            <Typography
              color={
                field === "overdueAmount" && payables[field] > 0
                  ? "error"
                  : undefined
              }
              key={field}
              variant="subtitle2"
            >
              {tInventory(`supplierBills.payables.${field}`)}{" "}
              {formatMoney(payables[field], payables.priceCurrency, {
                maximumFractionDigits: 2,
              })}
            </Typography>
          ))}
        </TotalsStack>
      )}
      <DataGrid
        {...DATA_GRID_PROPS}
        apiRef={payablesApiRef}
        columns={payableColumns}
        disableColumnFilter
        disableColumnMenu
        disableColumnSorting
        getRowId={({ supplierId }) => supplierId}
        loading={loading || isValidatingPayables}
        rows={payables?.suppliers ?? []}
      />
      <Typography variant="subtitle2">
        {tInventory("supplierBills.list")}
      </Typography>
      <DataGrid
        {...DATA_GRID_PROPS}
        apiRef={apiRef}
        columns={columns}
        filterMode="server"
        filterModel={filterModel}
        loading={loading || isValidating}
        onFilterModelChange={handleFilterModelChange}
        onPaginationModelChange={handlePaginationModelChange}
        onSortModelChange={handleSortModelChange}
        pageSizeOptions={getPageSizeOptions(paginationModel.pageSize)}
        paginationMode="server"
        paginationModel={paginationModel}
        rowCount={rowCount}
        rows={rows}
        sortingMode="server"
        sortModel={sortModel}
      />
    </>
  );
};

export default SupplierBills;
