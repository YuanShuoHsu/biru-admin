"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useCallback, useMemo } from "react";
import useSWR from "swr";

import IncidentDialog, { INCIDENT_FORM_ID } from "../../IncidentDialog";

import DataGrid from "@/components/DataGrid";
import EmptyCell, { renderEmptyableCell } from "@/components/EmptyCell";
import OrderLink from "@/components/OrderLink";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";
import { DEFAULT_PAGE_SIZE, getPageSizeOptions } from "@/constants/pagination";

import { useDataGridQueryState } from "@/hooks/useDataGridQueryState";

import { Edit } from "@mui/icons-material";
import { Chip, IconButton, Link, Tooltip } from "@mui/material";
import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";
import { useGridApiRef } from "@mui/x-data-grid";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  IngredientIncident,
  IngredientIncidentListResponse,
} from "@/types/inventory";

import { getGridSearchParams } from "@/utils/dataGrid";
import { fetcher } from "@/utils/fetcher";
import { getHref } from "@/utils/href";
import { localize } from "@/utils/locale";

interface IncidentsProps {
  canUpdate?: boolean;
  loading?: boolean;
  organizationSlug?: string;
  page?: number;
  pageSize?: number;
  rowCount?: number;
  rows?: IngredientIncident[];
}

const Incidents = ({
  canUpdate = false,
  loading = false,
  organizationSlug = "",
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
  rowCount: initialRowCount = 0,
  rows: initialRows = [],
}: IncidentsProps) => {
  const { handlePaginationModelChange, paginationModel } =
    useDataGridQueryState({ page, pageSize });

  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const locale = useLocale();

  const apiRef = useGridApiRef();

  const tCommon = useTranslations("common");
  const tInventory = useTranslations("inventory");
  const tOrders = useTranslations("orders");

  const {
    data: { data: rows, total: rowCount } = {
      data: initialRows,
      total: initialRowCount,
    },
    isValidating,
    mutate,
  } = useSWR(
    !loading &&
      `/api/organizations/${organizationSlug}/ingredient-incidents?${getGridSearchParams(
        {
          page: paginationModel.page + 1,
          pageSize: paginationModel.pageSize,
        },
      )}`,
    (url: string) => fetcher<IngredientIncidentListResponse>(url),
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

  const handleUpdate = useCallback(
    (incident: IngredientIncident) =>
      setDialog({
        content: (
          <IncidentDialog
            incident={incident}
            mutate={mutate}
            organizationSlug={organizationSlug}
          />
        ),
        formId: INCIDENT_FORM_ID,
        open: true,
        title: incident.ingredientName
          ? tCommon("titleWithTarget", {
              target: localize(incident.ingredientName, locale),
              title: tInventory("incidents.actions.update.title"),
            })
          : tInventory("incidents.actions.update.title"),
      }),
    [locale, mutate, organizationSlug, setDialog, tCommon, tInventory],
  );

  const columns = useMemo<GridColDef[]>(
    () => [
      ...(canUpdate
        ? [
            {
              disableExport: true,
              field: "actions",
              headerName: tInventory("lots.actions.label"),
              renderCell: ({
                row,
              }: GridRenderCellParams<IngredientIncident>) => (
                <Tooltip title={tInventory("incidents.actions.update.title")}>
                  <IconButton onClick={() => handleUpdate(row)} size="small">
                    <Edit fontSize="small" />
                  </IconButton>
                </Tooltip>
              ),
              resizable: false,
            },
          ]
        : []),
      {
        field: "status",
        headerName: tInventory("incidents.status.label"),
        renderCell: ({
          formattedValue,
          row,
        }: GridRenderCellParams<IngredientIncident>) => (
          <Chip
            color={row.resolvedAt ? "success" : "warning"}
            label={formattedValue}
            size="small"
            variant="outlined"
          />
        ),
        valueGetter: (_value: unknown, row: IngredientIncident) =>
          tInventory(
            row.resolvedAt
              ? "incidents.status.options.resolved"
              : "incidents.status.options.open",
          ),
      },
      {
        field: "discoveredAt",
        headerName: tInventory("incidents.discoveredAt.label"),
        valueFormatter: (value: string) =>
          format.dateTime(new Date(value), "short"),
      },
      {
        field: "reason",
        headerName: tInventory("incidents.reason.label"),
        maxWidth: 320,
      },
      {
        field: "ingredientName",
        headerName: tInventory("ingredients.name.label"),
        renderCell: ({
          row: { lotId },
          value,
        }: GridRenderCellParams<IngredientIncident>) =>
          value ? (
            lotId ? (
              <Link
                href={getHref(`/inventory/lot-trace/${lotId}`, {
                  organization: organizationSlug,
                })}
                underline="hover"
              >
                {value}
              </Link>
            ) : (
              value
            )
          ) : (
            <EmptyCell />
          ),
        valueGetter: (value: IngredientIncident["ingredientName"]) =>
          value && localize(value, locale),
      },
      {
        field: "supplierLotNumber",
        headerName: tInventory("supplierLotNumber.label"),
        renderCell: renderEmptyableCell,
      },
      {
        field: "confirmationNumber",
        headerName: tOrders("confirmationNumber"),
        renderCell: ({ value }: GridRenderCellParams<IngredientIncident>) =>
          value ? (
            <OrderLink
              confirmationNumber={value}
              organizationSlug={organizationSlug}
            />
          ) : (
            <EmptyCell />
          ),
      },
      {
        field: "action",
        headerName: tInventory("incidents.action.label"),
        maxWidth: 320,
        renderCell: renderEmptyableCell,
      },
      {
        field: "resolvedAt",
        headerName: tInventory("incidents.resolvedAt"),
        renderCell: renderEmptyableCell,
        valueFormatter: (value: IngredientIncident["resolvedAt"]) =>
          value ? format.dateTime(new Date(value), "short") : "",
      },
      {
        field: "resolvedByName",
        headerName: tInventory("incidents.resolvedByName"),
        renderCell: renderEmptyableCell,
        valueGetter: (value: string | null, row: IngredientIncident) =>
          row.resolvedAt ? (value ?? tCommon("deletedAccount")) : null,
      },
      {
        field: "resolvedByEmail",
        headerName: tInventory("incidents.resolvedByEmail"),
        renderCell: renderEmptyableCell,
      },
      {
        field: "createdByName",
        headerName: tInventory("incidents.createdByName"),
        valueGetter: (value: string | null) =>
          value ?? tCommon("deletedAccount"),
      },
      {
        field: "createdByEmail",
        headerName: tInventory("incidents.createdByEmail"),
        renderCell: renderEmptyableCell,
      },
      {
        field: "createdAt",
        headerName: tInventory("createdAt"),
        valueFormatter: (value: string) =>
          format.dateTime(new Date(value), "short"),
      },
    ],
    [
      canUpdate,
      format,
      handleUpdate,
      locale,
      organizationSlug,
      tCommon,
      tInventory,
      tOrders,
    ],
  );

  return (
    <DataGrid
      {...DATA_GRID_PROPS}
      apiRef={apiRef}
      columns={columns}
      disableColumnFilter
      disableColumnMenu
      disableColumnSorting
      loading={loading || isValidating}
      onPaginationModelChange={handlePaginationModelChange}
      pageSizeOptions={getPageSizeOptions(paginationModel.pageSize)}
      paginationMode="server"
      paginationModel={paginationModel}
      rowCount={rowCount}
      rows={rows}
      slotProps={{
        ...DATA_GRID_PROPS.slotProps,
        toolbar: { disableQuickFilter: true, exportDateField: "discoveredAt" },
      }}
    />
  );
};

export default Incidents;
