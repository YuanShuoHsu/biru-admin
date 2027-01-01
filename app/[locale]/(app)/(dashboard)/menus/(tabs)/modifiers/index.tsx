"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useCallback, useMemo } from "react";
import useSWR from "swr";

import UpdateModifierDialog from "./UpdateModifierDialog";

import AuditLogButton from "@/components/AuditLogButton";
import DataGrid from "@/components/DataGrid";
import { renderEmptyableCell } from "@/components/EmptyCell";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";
import { ITEM_AVAILABILITY_COLOR_MAP } from "@/constants/itemAvailability";
import { MODE_COLORS } from "@/constants/orderMode";

import { useFormatMoney } from "@/hooks/useFormatMoney";

import { Edit, SoupKitchen } from "@mui/icons-material";
import { Chip, IconButton, Stack, Tooltip } from "@mui/material";
import { styled } from "@mui/material/styles";
import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";
import { useGridApiRef } from "@mui/x-data-grid";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  StoreCatalogModifier,
  StoreCatalogModifierListResponse,
} from "@/types/catalog";

import { getHref } from "@/utils/href";
import { localize } from "@/utils/locale";
import { getStoreOrderModes } from "@/utils/orderModes";

const ActionsStack = styled(Stack)(({ theme }) => ({
  height: "100%",
  alignItems: "center",
  gap: theme.spacing(1),
}));

const StyledIconButton = styled(IconButton, {
  shouldForwardProp: (prop) => prop !== "visible",
})<{ visible: boolean }>(({ visible }) => ({
  visibility: visible ? "visible" : "hidden",
}));

const ChipsStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(0.5),
  height: "100%",
}));

interface MenusModifiersProps {
  canEditPrice?: boolean;
  canUpdateAvailability?: boolean;
  canViewAuditLog?: boolean;
  canViewRecipe?: boolean;
  canWrite?: boolean;
  driveThruEnabled?: boolean;
  loading?: boolean;
  organizationSlug?: string;
  rows?: StoreCatalogModifier[];
}

const MenusModifiers = ({
  canEditPrice = false,
  canUpdateAvailability = false,
  canViewAuditLog = false,
  canViewRecipe = false,
  canWrite = false,
  driveThruEnabled = true,
  loading = false,
  organizationSlug = "",
  rows: initialRows = [],
}: MenusModifiersProps) => {
  const apiRef = useGridApiRef();

  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const formatMoney = useFormatMoney();

  const locale = useLocale();

  const tCatalog = useTranslations("catalog");
  const tCommon = useTranslations("common");
  const tInventory = useTranslations("inventory");
  const tMenus = useTranslations("menus");
  const tOrder = useTranslations("order");

  const {
    data: { data: rows } = { data: initialRows },
    isValidating,
    mutate,
  } = useSWR<Pick<StoreCatalogModifierListResponse, "data">>(
    !loading && `/api/organizations/${organizationSlug}/catalog/modifiers`,
    {
      fallbackData: { data: initialRows },
      onSuccess: () => {
        setTimeout(() => {
          apiRef.current?.autosizeColumns(autosizeOptions);
        }, 0);
      },
    },
  );

  const handleUpdateModifier = useCallback(
    (modifier: StoreCatalogModifier) => {
      setDialog({
        content: (
          <UpdateModifierDialog
            canEditPrice={canEditPrice}
            canWrite={canWrite}
            driveThruEnabled={driveThruEnabled}
            modifier={modifier}
            mutate={mutate}
            organizationSlug={organizationSlug}
          />
        ),
        formId: "update-modifier-form",
        open: true,
        title: tMenus("modifiers.actions.updateModifier.title"),
      });
    },
    [
      canEditPrice,
      canWrite,
      driveThruEnabled,
      mutate,
      organizationSlug,
      setDialog,
      tMenus,
    ],
  );

  const canUpdateModifier = useCallback(
    ({ settings }: StoreCatalogModifier) =>
      canWrite ||
      (canUpdateAvailability && settings.availability !== "Discontinued"),
    [canUpdateAvailability, canWrite],
  );

  const hasUpdatableModifier = useMemo(
    () => rows.some(canUpdateModifier),
    [canUpdateModifier, rows],
  );

  const columns = useMemo<GridColDef[]>(
    () => [
      ...(hasUpdatableModifier || canViewAuditLog || canViewRecipe
        ? [
            {
              disableColumnMenu: true,
              disableExport: true,
              field: "actions",
              filterable: false,
              headerName: tMenus("modifiers.actions.label"),
              renderCell: ({
                row,
              }: GridRenderCellParams<StoreCatalogModifier>) => (
                <ActionsStack direction="row">
                  {hasUpdatableModifier && (
                    <Tooltip
                      title={tMenus("modifiers.actions.updateModifier.title")}
                    >
                      <StyledIconButton
                        onClick={() => {
                          if (canUpdateModifier(row)) handleUpdateModifier(row);
                        }}
                        size="small"
                        visible={canUpdateModifier(row)}
                      >
                        <Edit fontSize="small" />
                      </StyledIconButton>
                    </Tooltip>
                  )}
                  {canViewRecipe && (
                    <Tooltip title={tInventory("recipes.label")}>
                      <IconButton
                        href={getHref(
                          `/menus/modifiers/${row.id}/ingredients`,
                          { organization: organizationSlug },
                        )}
                        size="small"
                      >
                        <SoupKitchen fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  )}
                  {canViewAuditLog && <AuditLogButton resourceId={row.id} />}
                </ActionsStack>
              ),
              resizable: false,
              sortable: false,
            },
          ]
        : []),
      {
        field: "displayName",
        headerName: tMenus("modifiers.displayName.label"),
        valueGetter: (_value: unknown, { displayName }: StoreCatalogModifier) =>
          localize(displayName, locale),
      },
      {
        field: "catalogModifierGroupName",
        headerName: tMenus("modifierGroups.label"),
        valueGetter: (
          _value: unknown,
          { catalogModifierGroupName }: StoreCatalogModifier,
        ) => localize(catalogModifierGroupName, locale),
      },
      {
        field: "availability",
        headerName: tMenus("availability.label"),
        renderCell: ({
          row: {
            settings: { availability },
          },
          value,
        }: GridRenderCellParams<StoreCatalogModifier>) => (
          <Chip
            color={ITEM_AVAILABILITY_COLOR_MAP[availability]}
            label={value}
            size="small"
            variant="outlined"
          />
        ),
        valueGetter: (
          _value: unknown,
          { settings: { autoSoldOut, availability } }: StoreCatalogModifier,
        ) =>
          autoSoldOut && availability === "SoldOut"
            ? tMenus("availability.autoSoldOut")
            : tMenus(`availability.options.${availability}`),
      },
      {
        field: "priceAdjustment",
        headerName: tMenus("modifiers.priceAdjustment.label"),
        type: "number",
        valueFormatter: (
          value: number | null,
          { priceCurrency }: StoreCatalogModifier,
        ) =>
          value == null
            ? tMenus("listings.followBrandPrice")
            : formatMoney(value, priceCurrency),
        valueGetter: (_value: unknown, { settings }: StoreCatalogModifier) =>
          settings.priceAdjustment == null
            ? null
            : Number(settings.priceAdjustment),
      },
      {
        field: "suggestedPriceAdjustment",
        headerName: tCatalog("modifiers.priceAdjustment.label"),
        renderCell: renderEmptyableCell,
        type: "number",
        valueFormatter: (value: number | null) =>
          value == null ? "" : format.number(value),
        valueGetter: (
          _value: unknown,
          { priceAdjustment }: StoreCatalogModifier,
        ) => (priceAdjustment == null ? null : Number(priceAdjustment)),
      },
      {
        field: "availableModes",
        headerName: tMenus("availableModes.label"),
        renderCell: ({ row }: GridRenderCellParams<StoreCatalogModifier>) => (
          <ChipsStack direction="row">
            {getStoreOrderModes(driveThruEnabled)
              .filter((mode) => row.settings.availableModes.includes(mode))
              .map((mode) => (
                <Chip
                  color={MODE_COLORS[mode]}
                  key={mode}
                  label={tOrder(`mode.${mode}.label`)}
                  size="small"
                  variant="outlined"
                />
              ))}
          </ChipsStack>
        ),
        sortable: false,
        valueGetter: (_value: unknown, { settings }: StoreCatalogModifier) =>
          getStoreOrderModes(driveThruEnabled)
            .filter((mode) => settings.availableModes.includes(mode))
            .map((mode) => tOrder(`mode.${mode}.label`))
            .join(tCommon("delimiter")),
      },
      {
        field: "inventoryLevel",
        headerName: tMenus("items.offers.inventoryLevel.value.label"),
        renderCell: renderEmptyableCell,
        sortable: false,
        valueGetter: (
          _value: unknown,
          { settings: { dailyLimit, inventoryLevel } }: StoreCatalogModifier,
        ) =>
          [
            inventoryLevel?.value == null
              ? ""
              : dailyLimit == null
                ? format.number(inventoryLevel.value)
                : `${format.number(inventoryLevel.value)} / ${format.number(dailyLimit)}`,
            inventoryLevel?.unitText,
          ]
            .join(" ")
            .trim(),
      },
      {
        field: "eligibleQuantity",
        headerName: tMenus("items.offers.eligibleQuantity.maxValue.label"),
        renderCell: renderEmptyableCell,
        sortable: false,
        valueGetter: (
          _value: unknown,
          { settings: { eligibleQuantity } }: StoreCatalogModifier,
        ) =>
          eligibleQuantity == null
            ? ""
            : format.number(eligibleQuantity.maxValue),
      },
      {
        field: "ownerOrganizationId",
        headerName: tCatalog("sections.scope.label"),
        valueGetter: (value: StoreCatalogModifier["ownerOrganizationId"]) =>
          tCatalog(
            value === null
              ? "sections.scope.brand"
              : "sections.scope.exclusive",
          ),
      },
      {
        field: "updatedAt",
        headerName: tMenus("updatedAt"),
        type: "dateTime",
        valueFormatter: (value: Date) => format.dateTime(value, "short"),
        valueGetter: (value: string) => new Date(value),
      },
    ],
    [
      canUpdateModifier,
      canViewAuditLog,
      canViewRecipe,
      driveThruEnabled,
      format,
      formatMoney,
      handleUpdateModifier,
      hasUpdatableModifier,
      locale,
      organizationSlug,
      tCatalog,
      tCommon,
      tInventory,
      tMenus,
      tOrder,
    ],
  );

  return (
    <DataGrid
      {...DATA_GRID_PROPS}
      apiRef={apiRef}
      columns={columns}
      loading={loading || isValidating}
      rows={rows}
    />
  );
};

export default MenusModifiers;
