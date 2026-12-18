"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useCallback, useMemo } from "react";
import useSWR from "swr";

import StockCell from "../../../StockCell";

import DataGrid from "@/components/DataGrid";
import EmptyCell, { renderEmptyableCell } from "@/components/EmptyCell";

import { DATA_GRID_PROPS } from "@/constants/dataGrid";
import { PLATFORM_TIMEZONE } from "@/constants/timezone";

import { useFormatMoney } from "@/hooks/useFormatMoney";

import { apiClient } from "@/lib/api-client";

import { ContentCut } from "@mui/icons-material";
import { Button, Chip, DialogContentText, Link, Stack } from "@mui/material";
import { styled } from "@mui/material/styles";
import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { Ingredient, IngredientLot } from "@/types/inventory";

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

const ExpiryStack = styled(Stack)(({ theme }) => ({
  height: "100%",
  alignItems: "center",
  gap: theme.spacing(1),
}));

interface IngredientLotsProps {
  canOpenPackage?: boolean;
  canViewPurchasing?: boolean;
  ingredient?: Ingredient;
  loading?: boolean;
  lots?: IngredientLot[];
  organizationSlug?: string;
}

const IngredientLots = ({
  canOpenPackage = false,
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
        field: "remaining",
        headerName: tInventory("lots.remaining.label"),
        renderCell: ({ value }: GridRenderCellParams<IngredientLot>) =>
          ingredient && (
            <StockCell ingredient={ingredient} quantity={Number(value)} />
          ),
        type: "number",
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
          row: { receiptId },
        }: GridRenderCellParams<IngredientLot>) =>
          receiptId ? (
            <Link
              href={getHref(`/inventory/receipts/${receiptId}`, {
                organization: organizationSlug,
              })}
            >
              {formattedValue}
            </Link>
          ) : undefined,
        valueGetter: (_value: unknown, row: IngredientLot) =>
          tInventory(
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
      {
        field: "createdAt",
        headerName: tInventory("lots.createdAt.label"),
        valueFormatter: (value: string) =>
          format.dateTime(new Date(value), "short"),
      },
    ],
    [
      canViewPurchasing,
      format,
      formatMoney,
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
