"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import useSWR from "swr";

import IncidentDialog, { INCIDENT_FORM_ID } from "../../IncidentDialog";
import TransferStatusChip from "../../TransferStatusChip";
import UntrackedIngredientsAlert from "../../UntrackedIngredientsAlert";

import DataGrid from "@/components/DataGrid";
import EmptyCell, { renderEmptyableCell } from "@/components/EmptyCell";
import OrderLink from "@/components/OrderLink";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";
import { MODE_COLORS } from "@/constants/orderMode";
import { STATUS_COLORS } from "@/constants/orders";
import {
  DEFAULT_PAGINATION_QUERY,
  getPageSizeOptions,
} from "@/constants/pagination";
import { PLATFORM_TIMEZONE } from "@/constants/timezone";

import { useCsvDownload } from "@/hooks/useCsvDownload";
import { useDataGridQueryState } from "@/hooks/useDataGridQueryState";
import { useUpdateQuery } from "@/hooks/useUpdateQuery";

import { Add } from "@mui/icons-material";
import {
  Alert,
  Button,
  Chip,
  Link,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";
import { useGridApiRef } from "@mui/x-data-grid";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { lotTraceScopeValues } from "@/types/api";
import type {
  IngredientIncidentListResponse,
  LotTrace as LotTraceResponse,
  LotTraceScope,
  LotTransfer,
  TracedLot,
  TracedOrder,
} from "@/types/inventory";

import { fetcher } from "@/utils/fetcher";
import { getHref } from "@/utils/href";
import { getLotTracePath } from "@/utils/inventory";
import { localize } from "@/utils/locale";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

const ToolbarStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(2),
}));

const NameStack = styled(Stack)(({ theme }) => ({
  height: "100%",
  alignItems: "center",
  gap: theme.spacing(1),
}));

interface LotTraceProps {
  canCreateIncident: boolean;
  canExport: boolean;
  canViewPurchasing: boolean;
  initialTrace: LotTraceResponse;
  lotId: string;
  organizationSlug: string;
  page: number;
  pageSize: number;
  scope: LotTraceScope;
}

const LotTrace = ({
  canCreateIncident,
  canExport,
  canViewPurchasing,
  initialTrace,
  lotId,
  organizationSlug,
  page,
  pageSize,
  scope: initialScope,
}: LotTraceProps) => {
  const [scope, setScope] = useState(initialScope);

  const { handlePaginationModelChange, paginationModel, setPaginationModel } =
    useDataGridQueryState({ page, pageSize });

  const updateQuery = useUpdateQuery();

  const { setDialog } = useDialogStore((state) => state);

  const { download, downloading } = useCsvDownload();

  const format = useFormatter();

  const locale = useLocale();

  const apiRef = useGridApiRef();

  const tCommon = useTranslations("common");
  const tInventory = useTranslations("inventory");
  const tOrder = useTranslations("order");
  const tOrders = useTranslations("orders");

  const { data: trace = initialTrace, isValidating } = useSWR(
    getLotTracePath(organizationSlug, lotId, scope, {
      page: paginationModel.page + 1,
      pageSize: paginationModel.pageSize,
    }),
    (url: string) => fetcher<LotTraceResponse>(url),
    {
      fallbackData: initialTrace,
      keepPreviousData: true,
      onSuccess: () => {
        setTimeout(() => {
          apiRef.current?.autosizeColumns(autosizeOptions);
        }, 0);
      },
    },
  );

  const { lots } = trace;

  const { data: incidents, mutate: mutateIncidents } =
    useSWR<IngredientIncidentListResponse>(
      `/api/organizations/${organizationSlug}/ingredient-incidents?${new URLSearchParams({ limit: "1", lotId })}`,
    );

  const handleScopeChange = (value: LotTraceScope | null) => {
    if (!value) return;

    setScope(value);
    setPaginationModel((previous) => ({ ...previous, page: 0 }));

    updateQuery({ page: "1", scope: value });
  };

  const handleCreateIncident = () =>
    setDialog({
      content: (
        <IncidentDialog
          lotId={lotId}
          mutate={mutateIncidents}
          organizationSlug={organizationSlug}
        />
      ),
      formId: INCIDENT_FORM_ID,
      open: true,
      title: tInventory("incidents.actions.create.title"),
    });

  const lotColumns = useMemo<GridColDef[]>(() => {
    const formatQuantity = (value: string | null, row: TracedLot) =>
      value
        ? `${format.number(Number(value))} ${tInventory(`units.${row.unitCode}`)}`
        : "";

    return [
      {
        field: "ingredientName",
        headerName: tInventory("ingredients.name.label"),
        renderCell: ({ row, value }: GridRenderCellParams<TracedLot>) => (
          <NameStack direction="row">
            <Link
              href={getHref(`/inventory/ingredients/${row.ingredientId}/lots`, {
                organization: organizationSlug,
              })}
              underline="hover"
            >
              {value}
            </Link>
            {row.derived && (
              <Chip
                label={tInventory("lotTrace.derived")}
                size="small"
                variant="outlined"
              />
            )}
          </NameStack>
        ),
        valueGetter: (value: TracedLot["ingredientName"]) =>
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
        valueFormatter: (value: TracedLot["expiresOn"]) =>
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
        renderCell: renderEmptyableCell,
        type: "number",
        valueFormatter: formatQuantity,
      },
    ];
  }, [canViewPurchasing, format, locale, organizationSlug, tInventory]);

  const transferColumns = useMemo<GridColDef[]>(
    () => [
      {
        field: "sentAt",
        headerName: tInventory("transfers.sentAt.label"),
        valueFormatter: (value: string) =>
          format.dateTime(new Date(value), "short"),
      },
      {
        field: "organizationName",
        headerName: tInventory("lotTrace.transfers.organizationName"),
        renderCell: ({
          row: { transferId },
          value,
        }: GridRenderCellParams<LotTransfer>) => (
          <Link
            href={getHref(`/inventory/transfers/${transferId}`, {
              organization: organizationSlug,
            })}
            underline="hover"
          >
            {value}
          </Link>
        ),
      },
      {
        field: "ingredientName",
        headerName: tInventory("ingredients.name.label"),
        valueGetter: (value: LotTransfer["ingredientName"]) =>
          localize(value, locale),
      },
      {
        field: "quantity",
        headerName: tInventory("transfers.quantity.label"),
        type: "number",
        valueFormatter: (value: string, { unitCode }: LotTransfer) =>
          `${format.number(Number(value))} ${tInventory(`units.${unitCode}`)}`,
      },
      {
        field: "status",
        headerName: tInventory("transfers.status.label"),
        renderCell: ({ row }: GridRenderCellParams<LotTransfer>) => (
          <TransferStatusChip direction="out" status={row.status} />
        ),
      },
    ],
    [format, locale, organizationSlug, tInventory],
  );

  const orderColumns = useMemo<GridColDef[]>(() => {
    const ingredients = new Map(lots.map((lot) => [lot.ingredientId, lot]));

    return [
      {
        field: "orderDate",
        headerName: tOrders("createdAt"),
        valueFormatter: (value: string) =>
          format.dateTime(new Date(value), "short"),
      },
      {
        field: "confirmationNumber",
        headerName: tOrders("confirmationNumber"),
        renderCell: ({ row }: GridRenderCellParams<TracedOrder>) => (
          <OrderLink
            confirmationNumber={row.confirmationNumber}
            orderNumber={row.orderNumber}
            organizationSlug={organizationSlug}
          />
        ),
      },
      { field: "orderNumber", headerName: tOrders("orderNumber") },
      {
        field: "mode",
        headerName: tOrders("mode"),
        renderCell: ({ row }: GridRenderCellParams<TracedOrder>) => (
          <Chip
            color={MODE_COLORS[row.mode]}
            label={tOrder(`mode.${row.mode}.label`)}
            size="small"
            variant="outlined"
          />
        ),
      },
      {
        field: "orderStatus",
        headerName: tOrders("orderStatus"),
        renderCell: ({ row }: GridRenderCellParams<TracedOrder>) => (
          <Chip
            color={STATUS_COLORS[row.orderStatus]}
            label={tOrders(`status.${row.orderStatus}`)}
            size="small"
            variant="outlined"
          />
        ),
      },
      {
        field: "items",
        headerName: tInventory("lotTrace.orders.items"),
        renderCell: renderEmptyableCell,
        valueGetter: (value: TracedOrder["items"]) =>
          value
            .map(
              ({ name, orderQuantity }) =>
                `${name} ${tCommon("multiply")} ${orderQuantity}`,
            )
            .join(tCommon("delimiter")),
      },
      {
        field: "allocations",
        headerName: tInventory("lotTrace.orders.allocations"),
        renderCell: ({ value }: GridRenderCellParams<TracedOrder>) =>
          value || <EmptyCell />,
        valueGetter: (value: TracedOrder["allocations"]) =>
          value
            .flatMap(({ ingredientId, quantity }) => {
              const ingredient = ingredients.get(ingredientId);

              return ingredient
                ? `${localize(ingredient.ingredientName, locale)} ${format.number(Number(quantity))} ${tInventory(`units.${ingredient.unitCode}`)}`
                : [];
            })
            .join(tCommon("delimiter")),
      },
    ];
  }, [
    format,
    locale,
    lots,
    organizationSlug,
    tCommon,
    tInventory,
    tOrder,
    tOrders,
  ]);

  return (
    <>
      <Alert severity="info">{tInventory("lotTrace.notice")}</Alert>
      <UntrackedIngredientsAlert ingredients={trace.untrackedIngredients} />
      {!!incidents?.total && (
        <Alert severity="info">
          {tInventory.rich("incidents.existing", {
            count: incidents.total,
            link: (chunks) => (
              <Link
                href={getHref("/inventory/incidents", {
                  ...DEFAULT_PAGINATION_QUERY,
                  organization: organizationSlug,
                })}
              >
                {chunks}
              </Link>
            ),
          })}
        </Alert>
      )}
      <DataGrid
        {...DATA_GRID_PROPS}
        columns={lotColumns}
        disableColumnFilter
        disableColumnMenu
        disableColumnSorting
        hideFooter
        rows={lots}
        showToolbar={false}
      />
      {trace.transfers.length > 0 && (
        <>
          <Alert severity="warning">
            {tInventory("lotTrace.transfers.notice")}
          </Alert>
          <DataGrid
            {...DATA_GRID_PROPS}
            columns={transferColumns}
            disableColumnFilter
            disableColumnMenu
            disableColumnSorting
            getRowId={({ itemId }) => itemId}
            hideFooter
            rows={trace.transfers}
            showToolbar={false}
          />
        </>
      )}
      <ToolbarStack direction="row">
        <ToggleButtonGroup
          aria-label={tInventory("lotTrace.scope.label")}
          color="primary"
          exclusive
          onChange={(_event, value: LotTraceScope | null) =>
            handleScopeChange(value)
          }
          size="small"
          value={scope}
        >
          {lotTraceScopeValues.map((value) => (
            <ToggleButton key={value} value={value}>
              {tInventory(`lotTrace.scope.options.${value}`)}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
        {canCreateIncident && (
          <Button
            onClick={handleCreateIncident}
            size="small"
            startIcon={<Add />}
            variant="contained"
          >
            {tInventory("incidents.actions.create.title")}
          </Button>
        )}
      </ToolbarStack>
      <DataGrid
        {...DATA_GRID_PROPS}
        apiRef={apiRef}
        columns={orderColumns}
        disableColumnFilter
        disableColumnMenu
        disableColumnSorting
        loading={isValidating}
        onPaginationModelChange={handlePaginationModelChange}
        pageSizeOptions={getPageSizeOptions(paginationModel.pageSize)}
        paginationMode="server"
        paginationModel={paginationModel}
        rowCount={trace.total}
        rows={trace.data}
        slotProps={{
          ...DATA_GRID_PROPS.slotProps,
          toolbar: {
            disableExport: !canExport,
            disableQuickFilter: true,
            exportDateField: "orderDate",
            exportingCsv: downloading,
            onExportCsv: (fileName) =>
              download(
                `/api/organizations/${organizationSlug}/ingredient-lots/${lotId}/orders/export.csv?scope=${scope}`,
                fileName,
              ),
          },
        }}
      />
    </>
  );
};

export default LotTrace;
