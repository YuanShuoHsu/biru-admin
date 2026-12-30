"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import useSWR from "swr";

import DataGrid from "@/components/DataGrid";
import { renderEmptyableCell } from "@/components/EmptyCell";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";
import { DEFAULT_PAGE_SIZE, getPageSizeOptions } from "@/constants/pagination";
import { PLATFORM_TIMEZONE } from "@/constants/timezone";

import { useDataGridQueryState } from "@/hooks/useDataGridQueryState";
import { useUpdateQuery } from "@/hooks/useUpdateQuery";

import { useRouter } from "@/i18n/navigation";

import { ReceiptLong } from "@mui/icons-material";
import {
  FormControlLabel,
  IconButton,
  Stack,
  Switch,
  Tooltip,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";
import { useGridApiRef } from "@mui/x-data-grid";

import type {
  IngredientLotEntry,
  IngredientLotEntryListResponse,
} from "@/types/inventory";

import { getDataGridSearchParams } from "@/utils/dataGrid";
import { fetcher } from "@/utils/fetcher";
import { getHref } from "@/utils/href";
import { getIngredientLotEntriesPath } from "@/utils/inventory";
import { localize } from "@/utils/locale";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

const ToolbarStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(2),
}));

interface LotEntriesProps {
  allStores?: boolean;
  canViewAllStores?: boolean;
  canViewPurchasing?: boolean;
  loading?: boolean;
  organizationSlug?: string;
  page?: number;
  pageSize?: number;
  quickFilterValue?: string;
  rowCount?: number;
  rows?: IngredientLotEntry[];
}

const LotEntries = ({
  allStores: initialAllStores = false,
  canViewAllStores = false,
  canViewPurchasing = false,
  loading = false,
  organizationSlug = "",
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
  quickFilterValue,
  rowCount: initialRowCount = 0,
  rows: initialRows = [],
}: LotEntriesProps) => {
  const [allStores, setAllStores] = useState(initialAllStores);

  const {
    filterModel,
    handleFilterModelChange,
    handlePaginationModelChange,
    paginationModel,
    setPaginationModel,
  } = useDataGridQueryState({ page, pageSize, quickFilterValue });

  const updateQuery = useUpdateQuery();

  const router = useRouter();

  const format = useFormatter();

  const locale = useLocale();

  const apiRef = useGridApiRef();

  const tInventory = useTranslations("inventory");

  const {
    data: { data: rows, total: rowCount } = {
      data: initialRows,
      total: initialRowCount,
    },
    isValidating,
  } = useSWR(
    !loading &&
      `${getIngredientLotEntriesPath(organizationSlug, allStores)}?${getDataGridSearchParams(paginationModel, filterModel, [])}`,
    (url: string) => fetcher<IngredientLotEntryListResponse>(url),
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

  const handleAllStoresChange = (checked: boolean) => {
    setAllStores(checked);
    setPaginationModel((previous) => ({ ...previous, page: 0 }));

    updateQuery({ allStores: checked ? "true" : "", page: "1" });
  };

  const columns = useMemo<GridColDef[]>(() => {
    const formatQuantity = (value: string, row: IngredientLotEntry) =>
      `${format.number(Number(value))} ${tInventory(`units.${row.unitCode}`)}`;

    return [
      {
        disableExport: true,
        field: "actions",
        headerName: tInventory("lots.actions.label"),
        renderCell: ({
          row: { lotId, organizationSlug: organization },
        }: GridRenderCellParams<IngredientLotEntry>) =>
          lotId && (
            <Tooltip title={tInventory("lotTrace.actions.viewOrders.title")}>
              <IconButton
                onClick={() =>
                  router.push(
                    getHref(`/inventory/lot-trace/${lotId}`, { organization }),
                  )
                }
                size="small"
              >
                <ReceiptLong fontSize="small" />
              </IconButton>
            </Tooltip>
          ),
        resizable: false,
      },
      ...(allStores
        ? [
            {
              field: "organizationName",
              headerName: tInventory("lotTrace.organizationName.label"),
            },
          ]
        : []),
      {
        field: "ingredientName",
        headerName: tInventory("ingredients.name.label"),
        valueGetter: (value: IngredientLotEntry["ingredientName"]) =>
          localize(value, locale),
      },
      {
        field: "supplierLotNumber",
        headerName: tInventory("supplierLotNumber.label"),
        renderCell: renderEmptyableCell,
      },
      ...(canViewPurchasing
        ? [
            {
              field: "supplierName",
              headerName: tInventory("receipts.supplierName.label"),
              renderCell: renderEmptyableCell,
            },
          ]
        : []),
      {
        field: "transferredFrom",
        headerName: tInventory("lotTrace.transferredFrom.label"),
        renderCell: renderEmptyableCell,
      },
      {
        field: "expiresOn",
        headerName: tInventory("lots.expiresOn.label"),
        renderCell: renderEmptyableCell,
        valueFormatter: (value: IngredientLotEntry["expiresOn"]) =>
          value
            ? format.dateTime(
                dayjs.tz(value, PLATFORM_TIMEZONE).toDate(),
                "date",
              )
            : "",
      },
      {
        field: "receivedAt",
        headerName: tInventory("lots.createdAt.label"),
        valueFormatter: (value: string) =>
          format.dateTime(new Date(value), "short"),
      },
      {
        field: "quantity",
        headerName: tInventory("lots.quantity.label"),
        type: "number",
        valueFormatter: formatQuantity,
      },
      {
        field: "remaining",
        headerName: tInventory("lots.remaining.label"),
        type: "number",
        valueFormatter: formatQuantity,
      },
      {
        field: "heldQuantity",
        headerName: tInventory("lots.heldQuantity.label"),
        type: "number",
        valueFormatter: formatQuantity,
      },
    ];
  }, [allStores, canViewPurchasing, format, locale, router, tInventory]);

  return (
    <>
      {canViewAllStores && (
        <ToolbarStack direction="row">
          <FormControlLabel
            control={
              <Switch
                checked={allStores}
                onChange={(_event, checked) => handleAllStoresChange(checked)}
              />
            }
            label={tInventory("lotTrace.allStores")}
          />
        </ToolbarStack>
      )}
      <DataGrid
        {...DATA_GRID_PROPS}
        apiRef={apiRef}
        columns={columns}
        disableColumnFilter
        disableColumnMenu
        disableColumnSorting
        filterMode="server"
        filterModel={filterModel}
        loading={loading || isValidating}
        onFilterModelChange={handleFilterModelChange}
        onPaginationModelChange={handlePaginationModelChange}
        pageSizeOptions={getPageSizeOptions(paginationModel.pageSize)}
        paginationMode="server"
        paginationModel={paginationModel}
        rowCount={rowCount}
        rows={rows}
      />
    </>
  );
};

export default LotEntries;
