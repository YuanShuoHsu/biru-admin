"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useCallback, useMemo } from "react";
import useSWR from "swr";

import LotHoldDialog, {
  LOT_HOLD_FORM_ID,
  type LotHoldAction,
} from "./LotHoldDialog";

import StockCell from "../../../StockCell";

import DataGrid from "@/components/DataGrid";
import EmptyCell, { renderEmptyableCell } from "@/components/EmptyCell";

import { DATA_GRID_PROPS } from "@/constants/dataGrid";
import { PLATFORM_TIMEZONE } from "@/constants/timezone";

import { useFormatMoney } from "@/hooks/useFormatMoney";

import { useRouter } from "@/i18n/navigation";

import { apiClient } from "@/lib/api-client";

import {
  Block,
  CheckCircleOutlined,
  ContentCut,
  DeleteOutlined,
  ReceiptLong,
} from "@mui/icons-material";
import {
  Alert,
  Button,
  Chip,
  DialogContentText,
  IconButton,
  Link,
  Stack,
  Tooltip,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  Ingredient,
  IngredientLot,
  IngredientMenuItem,
} from "@/types/inventory";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";
import { getHref } from "@/utils/href";
import { formatUnitPriceOf } from "@/utils/ingredients";
import { localize } from "@/utils/locale";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

const ToolbarStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(2),
}));

const ActionsStack = styled(Stack)({
  height: "100%",
  alignItems: "center",
});

const ExpiryStack = styled(Stack)(({ theme }) => ({
  height: "100%",
  alignItems: "center",
  gap: theme.spacing(1),
}));

interface IngredientLotsProps {
  canHoldLot?: boolean;
  canOpenPackage?: boolean;
  canResolveHold?: boolean;
  canViewPurchasing?: boolean;
  ingredient?: Ingredient;
  loading?: boolean;
  lots?: IngredientLot[];
  organizationSlug?: string;
}

const IngredientLots = ({
  canHoldLot = false,
  canOpenPackage = false,
  canResolveHold = false,
  canViewPurchasing = false,
  ingredient,
  loading = false,
  lots: initialLots = [],
  organizationSlug,
}: IngredientLotsProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const formatMoney = useFormatMoney();

  const locale = useLocale();

  const router = useRouter();

  const tCommon = useTranslations("common");
  const tInventory = useTranslations("inventory");

  const {
    data: rows = initialLots,
    isValidating,
    mutate,
  } = useSWR(
    !loading && ingredient && `/api/ingredients/${ingredient.id}/lots`,
    (url: string) => fetcher<IngredientLot[]>(url),
    { fallbackData: initialLots },
  );

  const hasHeldLot = rows.some(({ heldAt }) => heldAt);

  const { data: affectedItems = [] } = useSWR<IngredientMenuItem[]>(
    ingredient && hasHeldLot && `/api/ingredients/${ingredient.id}/menu-items`,
  );

  const today = dayjs().tz(PLATFORM_TIMEZONE).format("YYYY-MM-DD");

  const handleOpenPackage = useCallback(() => {
    if (!ingredient) return;

    const name = localize(ingredient.name, locale);

    setDialog({
      content: (
        <DialogContentText>
          {tInventory.rich("lots.actions.openPackage.confirm", {
            bold: (chunks) => <strong>{chunks}</strong>,
            name,
          })}
        </DialogContentText>
      ),
      onConfirm: async () => {
        try {
          await apiClient.POST("/api/ingredients/{ingredientId}/open", {
            params: { path: { ingredientId: ingredient.id } },
          });

          enqueueSnackbar(
            tInventory("lots.actions.openPackage.success", { name }),
            { variant: "success" },
          );

          void mutate();
        } catch (error) {
          enqueueSnackbar(getErrorMessage(error), { variant: "error" });
        }
      },
      open: true,
      title: tInventory("lots.actions.openPackage.title"),
    });
  }, [ingredient, locale, mutate, setDialog, tInventory]);

  const handleLotHold = useCallback(
    (action: LotHoldAction, lot: IngredientLot) => {
      if (!ingredient) return;

      setDialog({
        content: (
          <LotHoldDialog
            action={action}
            ingredient={ingredient}
            lot={lot}
            mutate={mutate}
          />
        ),
        formId: LOT_HOLD_FORM_ID,
        open: true,
        title: tInventory(`lots.actions.${action}.title`),
      });
    },
    [ingredient, mutate, setDialog, tInventory],
  );

  const handleViewOrders = useCallback(
    ({ id }: IngredientLot) =>
      router.push(
        getHref(`/inventory/lot-trace/${id}`, {
          organization: organizationSlug,
        }),
      ),
    [organizationSlug, router],
  );

  const columns = useMemo<GridColDef[]>(
    () => [
      {
        field: "expiresOn",
        headerName: tInventory("lots.expiresOn.label"),
        renderCell: ({ value }: GridRenderCellParams<IngredientLot>) =>
          value ? (
            <ExpiryStack direction="row">
              {format.dateTime(
                dayjs.tz(value, PLATFORM_TIMEZONE).toDate(),
                "date",
              )}
              {value <= today && (
                <Chip
                  color={value < today ? "error" : "warning"}
                  label={tInventory(
                    value < today
                      ? "lots.expiresOn.expired"
                      : "lots.expiresOn.today",
                  )}
                  size="small"
                  variant="outlined"
                />
              )}
            </ExpiryStack>
          ) : (
            <EmptyCell />
          ),
      },
      {
        field: "supplierLotNumber",
        headerName: tInventory("supplierLotNumber.label"),
        renderCell: renderEmptyableCell,
      },
      ...(hasHeldLot
        ? [
            {
              field: "heldQuantity",
              headerName: tInventory("lots.heldQuantity.label"),
              renderCell: ({ value }: GridRenderCellParams<IngredientLot>) =>
                value && ingredient ? (
                  <StockCell ingredient={ingredient} quantity={Number(value)} />
                ) : (
                  <EmptyCell />
                ),
              type: "number" as const,
            },
          ]
        : []),
      {
        field: "remaining",
        headerName: tInventory("lots.remaining.label"),
        renderCell: ({ value }: GridRenderCellParams<IngredientLot>) =>
          ingredient && (
            <StockCell ingredient={ingredient} quantity={Number(value)} />
          ),
        type: "number",
      },
      {
        field: "actions",
        headerName: tInventory("lots.actions.label"),
        renderCell: ({ row }: GridRenderCellParams<IngredientLot>) => (
          <ActionsStack direction="row">
            <Tooltip title={tInventory("lotTrace.actions.viewOrders.title")}>
              <IconButton onClick={() => handleViewOrders(row)} size="small">
                <ReceiptLong fontSize="small" />
              </IconButton>
            </Tooltip>
            {!row.heldAt && canHoldLot && !ingredient?.unlimitedStock && (
              <Tooltip title={tInventory("lots.actions.hold.title")}>
                <IconButton
                  onClick={() => handleLotHold("hold", row)}
                  size="small"
                >
                  <Block fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
            {row.heldAt && canResolveHold && (
              <>
                <Tooltip title={tInventory("lots.actions.release.title")}>
                  <IconButton
                    onClick={() => handleLotHold("release", row)}
                    size="small"
                  >
                    <CheckCircleOutlined fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip title={tInventory("lots.actions.discard.title")}>
                  <IconButton
                    color="error"
                    onClick={() => handleLotHold("discard", row)}
                    size="small"
                  >
                    <DeleteOutlined fontSize="small" />
                  </IconButton>
                </Tooltip>
              </>
            )}
          </ActionsStack>
        ),
      },
      {
        field: "quantity",
        headerName: tInventory("lots.quantity.label"),
        renderCell: ({ value }: GridRenderCellParams<IngredientLot>) =>
          ingredient && (
            <StockCell ingredient={ingredient} quantity={Number(value)} />
          ),
        type: "number",
      },
      {
        field: "source",
        headerName: tInventory("lots.source.label"),
        renderCell: ({
          formattedValue,
          row: { receiptId, transferId },
        }: GridRenderCellParams<IngredientLot>) =>
          receiptId || transferId ? (
            <Link
              href={getHref(
                receiptId
                  ? `/inventory/receipts/${receiptId}`
                  : `/inventory/transfers/${transferId}`,
                { organization: organizationSlug },
              )}
            >
              {formattedValue}
            </Link>
          ) : undefined,
        valueGetter: (_value: unknown, row: IngredientLot) =>
          row.transferredFrom
            ? tInventory("lots.source.transfer", { store: row.transferredFrom })
            : tInventory(
                row.receiptId
                  ? "lots.source.options.receipt"
                  : row.productionBatchId
                    ? "lots.source.options.batch"
                    : "lots.source.options.other",
              ),
      },
      ...(canViewPurchasing
        ? [
            {
              field: "unitCost",
              headerName: tInventory("lots.unitCost.label"),
              renderCell: renderEmptyableCell,
              type: "number" as const,
              valueFormatter: (value: IngredientLot["unitCost"]) =>
                value == null || !ingredient
                  ? ""
                  : formatUnitPriceOf(Number(value), ingredient, {
                      format,
                      formatMoney,
                      tCommon,
                      tInventory,
                    }),
            },
          ]
        : []),
      {
        field: "openedAt",
        headerName: tInventory("lots.openedAt.label"),
        renderCell: renderEmptyableCell,
        valueFormatter: (value: IngredientLot["openedAt"]) =>
          value ? format.dateTime(new Date(value), "short") : "",
      },
      {
        field: "openedByName",
        headerName: tInventory("lots.openedByName.label"),
        renderCell: renderEmptyableCell,
        valueGetter: (value: string | null, row: IngredientLot) =>
          row.openedAt ? (value ?? tCommon("deletedAccount")) : null,
      },
      {
        field: "openedByEmail",
        headerName: tInventory("lots.openedByEmail.label"),
        renderCell: renderEmptyableCell,
      },
      ...(hasHeldLot
        ? [
            {
              field: "heldAt",
              headerName: tInventory("lots.heldAt.label"),
              renderCell: renderEmptyableCell,
              valueFormatter: (value: IngredientLot["heldAt"]) =>
                value ? format.dateTime(new Date(value), "short") : "",
            },
            {
              field: "holdReason",
              headerName: tInventory("lots.holdReason.label"),
              renderCell: renderEmptyableCell,
            },
            {
              field: "heldByName",
              headerName: tInventory("lots.heldByName.label"),
              renderCell: renderEmptyableCell,
              valueGetter: (value: string | null, row: IngredientLot) =>
                row.heldAt ? (value ?? tCommon("deletedAccount")) : null,
            },
            {
              field: "heldByEmail",
              headerName: tInventory("lots.heldByEmail.label"),
              renderCell: renderEmptyableCell,
            },
          ]
        : []),
      {
        field: "createdAt",
        headerName: tInventory("lots.createdAt.label"),
        valueFormatter: (value: string) =>
          format.dateTime(new Date(value), "short"),
      },
    ],
    [
      canHoldLot,
      canResolveHold,
      canViewPurchasing,
      format,
      formatMoney,
      handleLotHold,
      handleViewOrders,
      hasHeldLot,
      ingredient,
      organizationSlug,
      tCommon,
      tInventory,
      today,
    ],
  );

  return (
    <>
      {canOpenPackage &&
        ingredient &&
        !ingredient.recipeId &&
        !ingredient.unlimitedStock &&
        ingredient.openedShelfLifeDays != null &&
        !!ingredient.packageBaseQuantity && (
          <ToolbarStack direction="row">
            <Button
              onClick={handleOpenPackage}
              size="small"
              startIcon={<ContentCut />}
              variant="contained"
            >
              {tInventory("lots.actions.openPackage.title")}
            </Button>
          </ToolbarStack>
        )}
      {affectedItems.length > 0 && (
        <Alert severity="warning">
          {tInventory("lots.affectedItems", {
            items: format.list([
              ...new Set(
                affectedItems.map(({ name }) => localize(name, locale)),
              ),
            ]),
          })}
        </Alert>
      )}
      <DataGrid
        {...DATA_GRID_PROPS}
        columns={columns}
        disableColumnFilter
        disableColumnMenu
        disableColumnSorting
        loading={loading || isValidating}
        rows={rows}
      />
    </>
  );
};

export default IngredientLots;
