"use client";

import { useLocale, useTranslations } from "next-intl";
import { useCallback, useMemo } from "react";
import useSWR from "swr";

import TakeawayPackagingDialog from "./TakeawayPackagingDialog";

import DataGrid from "@/components/DataGrid";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";

import { useFormatMoney } from "@/hooks/useFormatMoney";
import { useTakeawayPackagingLabel } from "@/hooks/useTakeawayPackagingLabel";

import { Edit } from "@mui/icons-material";
import { Alert, Button, Stack } from "@mui/material";
import { styled } from "@mui/material/styles";
import type { GridColDef } from "@mui/x-data-grid";
import { useGridApiRef } from "@mui/x-data-grid";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { TakeawayPackaging as TakeawayPackagingRow } from "@/types/inventory";
import type { Organization } from "@/types/organizations";

import { localize } from "@/utils/locale";

const ToolbarStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(2),
}));

interface TakeawayPackagingProps {
  canViewPurchasing?: boolean;
  canWrite?: boolean;
  loading?: boolean;
  organization?: Organization;
  rows?: TakeawayPackagingRow[];
}

const TakeawayPackaging = ({
  canViewPurchasing = false,
  canWrite = false,
  loading = false,
  organization,
  rows: initialRows = [],
}: TakeawayPackagingProps) => {
  const currency = organization?.currency ?? "";
  const organizationSlug = organization?.slug ?? "";

  const apiRef = useGridApiRef();

  const { setDialog } = useDialogStore((state) => state);

  const formatMoney = useFormatMoney();
  const getLabel = useTakeawayPackagingLabel();

  const locale = useLocale();
  const tInventory = useTranslations("inventory");

  const {
    data: rows = initialRows,
    isValidating,
    mutate,
  } = useSWR<TakeawayPackagingRow[]>(
    !loading && `/api/organizations/${organizationSlug}/takeaway-packaging`,
    {
      fallbackData: initialRows,
      onSuccess: () => {
        setTimeout(() => {
          apiRef.current?.autosizeColumns(autosizeOptions);
        }, 0);
      },
    },
  );

  const handleUpdate = useCallback(
    () =>
      setDialog({
        content: (
          <TakeawayPackagingDialog
            mutate={mutate}
            organizationSlug={organizationSlug}
            rows={rows}
          />
        ),
        formId: "takeaway-packaging-form",
        open: true,
        title: tInventory("takeawayPackaging.actions.update.title"),
      }),
    [mutate, organizationSlug, rows, setDialog, tInventory],
  );

  const columns = useMemo<GridColDef[]>(
    () => [
      {
        field: "combination",
        headerName: tInventory("takeawayPackaging.combination.label"),
        valueGetter: (_value, { cupSeal, cupSize, servingTemperature }) =>
          getLabel({ cupSeal, cupSize, servingTemperature }),
      },
      {
        field: "recipeName",
        headerName: tInventory("recipes.label"),
        valueGetter: (_value, { recipeId, recipeName }) =>
          recipeId
            ? localize(recipeName, locale)
            : tInventory("takeawayPackaging.recipeId.unset"),
      },
      ...(canViewPurchasing
        ? [
            {
              field: "cost",
              headerName: tInventory("takeawayPackaging.cost.label"),
              valueFormatter: (
                value: TakeawayPackagingRow["cost"],
                { recipeId }: TakeawayPackagingRow,
              ) => {
                if (!recipeId) return "";

                return value == null
                  ? tInventory("takeawayPackaging.cost.unavailable")
                  : formatMoney(value, currency, { maximumFractionDigits: 2 });
              },
            },
          ]
        : []),
    ],
    [canViewPurchasing, currency, formatMoney, getLabel, locale, tInventory],
  );

  return (
    <>
      {canWrite && (
        <ToolbarStack direction="row">
          <Button
            onClick={handleUpdate}
            size="small"
            startIcon={<Edit />}
            variant="contained"
          >
            {tInventory("takeawayPackaging.actions.update.title")}
          </Button>
        </ToolbarStack>
      )}
      <Alert severity="info">
        {tInventory("takeawayPackaging.helperText")}
      </Alert>
      <DataGrid
        {...DATA_GRID_PROPS}
        apiRef={apiRef}
        columns={columns}
        getRowId={({ cupSeal, cupSize, servingTemperature }) =>
          `${servingTemperature}:${cupSize}:${cupSeal}`
        }
        loading={loading || isValidating}
        onPaginationModelChange={() =>
          apiRef.current?.autosizeColumns(autosizeOptions)
        }
        rows={rows}
      />
    </>
  );
};

export default TakeawayPackaging;
