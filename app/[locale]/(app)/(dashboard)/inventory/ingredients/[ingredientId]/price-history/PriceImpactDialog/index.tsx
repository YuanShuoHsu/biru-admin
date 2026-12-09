"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import useSWR from "swr";

import DataGrid from "@/components/DataGrid";
import DataGridErrorOverlay from "@/components/DataGridErrorOverlay";
import { renderEmptyableCell } from "@/components/EmptyCell";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";

import { useFormatMoney } from "@/hooks/useFormatMoney";

import { Alert, Box, Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";
import type { GridColDef } from "@mui/x-data-grid";
import { useGridApiRef } from "@mui/x-data-grid";

import type {
  Ingredient,
  IngredientPriceHistory,
  IngredientPriceImpact,
  IngredientPriceImpactItem,
} from "@/types/inventory";

import { fetcher } from "@/utils/fetcher";
import { formatUnitPriceOf } from "@/utils/ingredients";
import { localize } from "@/utils/locale";

const PERCENT_FORMAT = {
  maximumFractionDigits: 1,
  style: "percent",
} as const;

const ContentStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
}));

const SummaryStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  columnGap: theme.spacing(3),
  rowGap: theme.spacing(0.5),
}));

const GridBox = styled(Box)({
  height: 400,
});

interface PriceImpactDialogProps {
  history: IngredientPriceHistory;
  ingredient: Ingredient;
}

const PriceImpactDialog = ({ history, ingredient }: PriceImpactDialogProps) => {
  const format = useFormatter();

  const formatMoney = useFormatMoney();

  const locale = useLocale();

  const apiRef = useGridApiRef();

  const tCommon = useTranslations("common");
  const tInventory = useTranslations("inventory");

  const {
    data: impact,
    error,
    isLoading,
    mutate,
  } = useSWR(
    `/api/ingredients/${ingredient.id}/price-history/${history.id}/impact`,
    (url: string) => fetcher<IngredientPriceImpact>(url),
    {
      onSuccess: () => {
        setTimeout(() => {
          apiRef.current?.autosizeColumns(autosizeOptions);
        }, 0);
      },
    },
  );

  const formatUnitPrice = (value: number | null) =>
    value == null
      ? tInventory("priceHistory.impact.unpriced")
      : formatUnitPriceOf(
          value,
          { priceCurrency: impact?.currency, unitCode: ingredient.unitCode },
          { format, formatMoney, tCommon, tInventory },
        );

  const formatOptionalMoney = (value: number | null) =>
    value == null ? "" : formatMoney(value, impact?.currency);

  const formatRate = (value: number | null) =>
    value == null ? "" : format.number(value, PERCENT_FORMAT);

  const columns: GridColDef[] = [
    {
      field: "name",
      headerName: tInventory("priceHistory.impact.name"),
      valueGetter: (value: IngredientPriceImpactItem["name"]) =>
        localize(value, locale),
    },
    {
      field: "type",
      headerName: tInventory("priceHistory.impact.type.label"),
      valueGetter: (value: IngredientPriceImpactItem["type"]) =>
        tInventory(`priceHistory.impact.type.options.${value}`),
    },
    {
      field: "menuName",
      headerName: tInventory("priceHistory.impact.menuName"),
      valueGetter: (value: IngredientPriceImpactItem["menuName"]) =>
        localize(value, locale),
    },
    {
      field: "price",
      headerName: tInventory("priceHistory.impact.price"),
      renderCell: renderEmptyableCell,
      type: "number",
      valueFormatter: formatOptionalMoney,
    },
    {
      field: "costBefore",
      headerName: tInventory("priceHistory.impact.costBefore"),
      renderCell: renderEmptyableCell,
      type: "number",
      valueFormatter: formatOptionalMoney,
    },
    {
      field: "costAfter",
      headerName: tInventory("priceHistory.impact.costAfter"),
      renderCell: renderEmptyableCell,
      type: "number",
      valueFormatter: formatOptionalMoney,
    },
    {
      field: "costRateBefore",
      headerName: tInventory("priceHistory.impact.costRateBefore"),
      renderCell: renderEmptyableCell,
      type: "number",
      valueFormatter: formatRate,
    },
    {
      field: "costRateAfter",
      headerName: tInventory("priceHistory.impact.costRateAfter"),
      renderCell: renderEmptyableCell,
      type: "number",
      valueFormatter: formatRate,
    },
  ];

  return (
    <ContentStack>
      {impact &&
        (impact.previousHistoryId ? (
          <SummaryStack direction="row">
            <Typography variant="body2">
              {tInventory("priceHistory.impact.unitPriceChange", {
                after: formatUnitPrice(impact.unitPriceAfter),
                before: formatUnitPrice(impact.unitPriceBefore),
              })}
            </Typography>
            {impact.changeRate != null && (
              <Typography variant="body2">
                {tInventory("priceHistory.impact.changeRate", {
                  rate: format.number(impact.changeRate, {
                    ...PERCENT_FORMAT,
                    signDisplay: "exceptZero",
                  }),
                })}
              </Typography>
            )}
          </SummaryStack>
        ) : (
          <Alert severity="info">
            {tInventory("priceHistory.impact.noPrevious")}
          </Alert>
        ))}
      <Typography color="textSecondary" variant="body2">
        {tInventory("priceHistory.impact.costNote")}
      </Typography>
      <GridBox>
        <DataGrid
          {...DATA_GRID_PROPS}
          apiRef={apiRef}
          columns={columns}
          disableColumnFilter
          disableColumnSorting
          loading={isLoading}
          rows={impact?.items ?? []}
          showToolbar={false}
          slots={{
            ...DATA_GRID_PROPS.slots,
            noRowsOverlay: DataGridErrorOverlay,
          }}
          slotProps={{
            ...DATA_GRID_PROPS.slotProps,
            noRowsOverlay: { error, onRetry: () => mutate() },
          }}
        />
      </GridBox>
    </ContentStack>
  );
};

export default PriceImpactDialog;
