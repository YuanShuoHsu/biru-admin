"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useCallback, useMemo } from "react";
import useSWR from "swr";

import MenuLabelsCell from "./MenuLabelsCell";

import UpdateListingDialog from "@/app/[locale]/(app)/(dashboard)/menus/UpdateListingDialog";

import AuditLogButton from "@/components/AuditLogButton";
import DataGrid from "@/components/DataGrid";
import EmptyCell, { renderEmptyableCell } from "@/components/EmptyCell";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";
import { ITEM_AVAILABILITY_COLOR_MAP } from "@/constants/itemAvailability";
import {
  SERVING_TEMPERATURE_COLOR_MAP,
  SERVING_TEMPERATURE_OF_LEVEL,
  SWEETNESS_COLOR_MAP,
} from "@/constants/menus";
import { MODE_COLORS } from "@/constants/orderMode";
import {
  DEFAULT_PAGE_SIZE,
  DEFAULT_PAGINATION_QUERY,
  getPageSizeOptions,
} from "@/constants/pagination";

import { useDataGridQueryState } from "@/hooks/useDataGridQueryState";
import {
  useDateFilterOperators,
  useEnumFilterOperators,
  useNumberFilterOperators,
  useStringFilterOperators,
} from "@/hooks/useFilterOperators";
import { useFormatMoney } from "@/hooks/useFormatMoney";

import { useRouter } from "@/i18n/navigation";

import { Edit, Widgets } from "@mui/icons-material";
import { Box, Chip, IconButton, Stack, styled, Tooltip } from "@mui/material";
import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";
import { useGridApiRef } from "@mui/x-data-grid";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { orderModeValues } from "@/types/api";
import type { FilterOperator, SortDirection } from "@/types/dataGrid";
import type {
  MenuItem,
  MenuItemFilterField,
  MenuItemListResponse,
  MenuItemSortField,
} from "@/types/menus";
import type { PrepTimeResponse } from "@/types/orders";
import type { Organization } from "@/types/organizations";

import { getDataGridSearchParams } from "@/utils/dataGrid";
import { getMenuEnumOptions } from "@/utils/enumOptions";
import { fetcher } from "@/utils/fetcher";
import { localize } from "@/utils/locale";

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

const ImageStack = styled(Stack)({
  height: "100%",
  flexDirection: "row",
  alignItems: "center",
});

const StyledBox = styled(Box)(({ theme }) => ({
  position: "relative",
  width: theme.spacing(4),
  height: theme.spacing(4),
  borderRadius: theme.shape.borderRadius,
  overflow: "hidden",
}));

const ChipsStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(0.5),
  height: "100%",
}));

interface MenusMenuIdSectionIdProps {
  canEditPrice?: boolean;
  canUpdateAvailability?: boolean;
  canViewAuditLog?: boolean;
  canWrite?: boolean;
  filterField?: MenuItemFilterField;
  filterOperator?: FilterOperator;
  filterValue?: string;
  loading?: boolean;
  organization?: Organization;
  page?: number;
  pageSize?: number;
  prepTimes?: PrepTimeResponse[];
  quickFilterValue?: string;
  rowCount?: number;
  rows?: MenuItem[];
  menuSectionId?: string;
  sortBy?: MenuItemSortField;
  sortDirection?: SortDirection;
}

const MenusMenuIdSectionId = ({
  canEditPrice = false,
  canUpdateAvailability = false,
  canViewAuditLog = false,
  canWrite = false,
  filterField,
  filterOperator,
  filterValue,
  loading = false,
  organization,
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
  prepTimes,
  quickFilterValue,
  rowCount: initialRowCount = 0,
  rows: initialRows = [],
  menuSectionId = "",
  sortBy,
  sortDirection,
}: MenusMenuIdSectionIdProps) => {
  const openingHours = organization?.openingHours ?? "";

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

  const dateFilterOperators = useDateFilterOperators();
  const enumFilterOperators = useEnumFilterOperators();
  const numberFilterOperators = useNumberFilterOperators();
  const stringFilterOperators = useStringFilterOperators();

  const format = useFormatter();

  const formatMoney = useFormatMoney();

  const apiRef = useGridApiRef();

  const locale = useLocale();

  const router = useRouter();

  const searchParams = useSearchParams();

  const tCommon = useTranslations("common");
  const tMenus = useTranslations("menus");
  const tOrder = useTranslations("order");

  const enumOptions = useMemo(
    () => getMenuEnumOptions(tMenus, tOrder),
    [tMenus, tOrder],
  );

  const medianPrepMinutesOf = useMemo(
    () =>
      prepTimes &&
      new Map(
        prepTimes.map(({ medianMinutes, menuItemId }) => [
          menuItemId,
          medianMinutes,
        ]),
      ),
    [prepTimes],
  );

  const {
    data: { data: rows, total: rowCount } = {
      data: initialRows,
      total: initialRowCount,
    },
    mutate,
    isValidating,
  } = useSWR(
    !loading && [
      `/api/menu-sections/${menuSectionId}/menu-items`,
      filterModel.items[0]?.field,
      filterModel.items[0]?.operator,
      filterModel.items[0]?.value,
      filterModel.quickFilterValues,
      paginationModel.page,
      paginationModel.pageSize,
      sortModel,
    ],
    async () => {
      return fetcher<MenuItemListResponse>(
        `/api/menu-sections/${menuSectionId}/menu-items?${getDataGridSearchParams(paginationModel, filterModel, sortModel, enumOptions)}`,
      );
    },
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

  const handleManageItem = useCallback(
    ({ id }: MenuItem) => {
      const organizationQuery = searchParams.get("organization");
      const params = new URLSearchParams({
        ...(organizationQuery && { organization: organizationQuery }),
        ...DEFAULT_PAGINATION_QUERY,
      });
      router.push(
        `/menus/sections/${menuSectionId}/${id}/modifier-groups?${params.toString()}`,
      );
    },
    [router, searchParams, menuSectionId],
  );

  const handleUpdateItem = useCallback(
    (item: MenuItem) => {
      setDialog({
        content: (
          <UpdateListingDialog
            canEditPrice={canEditPrice}
            canWrite={canWrite}
            item={item}
            mutate={mutate}
            openingHours={openingHours}
          />
        ),
        formId: "update-listing-form",
        open: true,
        title: tMenus("listings.actions.updateListing.title"),
      });
    },
    [canEditPrice, canWrite, mutate, openingHours, setDialog, tMenus],
  );

  const canUpdateItem = useCallback(
    ({ offer }: MenuItem) =>
      canWrite ||
      (canUpdateAvailability &&
        !!offer &&
        offer.availability !== "Discontinued"),
    [canUpdateAvailability, canWrite],
  );

  const hasUpdatableItem = useMemo(
    () => rows.some(canUpdateItem),
    [canUpdateItem, rows],
  );

  const columns = useMemo<GridColDef[]>(
    () => [
      ...(canWrite || canUpdateAvailability || canViewAuditLog
        ? [
            {
              disableColumnMenu: true,
              disableExport: true,
              field: "actions",
              filterable: false,
              headerName: tMenus("items.actions.label"),
              renderCell: ({ row }: GridRenderCellParams<MenuItem>) => (
                <ActionsStack direction="row">
                  <Tooltip title={tMenus("items.actions.manageItem.title")}>
                    <IconButton
                      onClick={(event) => {
                        event.stopPropagation();

                        handleManageItem(row);
                      }}
                      size="small"
                    >
                      <Widgets fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  {hasUpdatableItem && (
                    <Tooltip
                      title={tMenus("listings.actions.updateListing.title")}
                    >
                      <StyledIconButton
                        onClick={(event) => {
                          event.stopPropagation();

                          if (canUpdateItem(row)) handleUpdateItem(row);
                        }}
                        size="small"
                        visible={canUpdateItem(row)}
                      >
                        <Edit fontSize="small" />
                      </StyledIconButton>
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
        field: "imageUrl",
        filterable: false,
        headerName: tMenus("items.image.label"),
        renderCell: ({ value }: { value?: string | null }) =>
          value && (
            <ImageStack>
              <StyledBox>
                <Image
                  alt={value}
                  fill
                  sizes="32px"
                  src={value}
                  style={{ objectFit: "cover" }}
                />
              </StyledBox>
            </ImageStack>
          ),
        resizable: false,
        sortable: false,
      },
      {
        field: "name",
        filterOperators: stringFilterOperators,
        headerName: tMenus("items.name.label"),
        valueGetter: (_value: unknown, row: MenuItem) =>
          localize(row.name, locale),
      },
      {
        field: "description",
        filterOperators: stringFilterOperators,
        headerName: `${tMenus("items.description.label")} ${tCommon("optional")}`,
        maxWidth: 320,
        renderCell: renderEmptyableCell,
        valueGetter: (_value: unknown, row: MenuItem) =>
          localize(row.description, locale),
      },
      {
        field: "servingTemperatures",
        filterOperators: enumFilterOperators,
        headerName: `${tMenus("items.servingTemperatures.label")} ${tCommon("optional")}`,
        type: "singleSelect",
        valueFormatter: (value: MenuItem["servingTemperatures"]) =>
          value
            .map((temperature) =>
              tMenus(`items.servingTemperatures.options.${temperature}`),
            )
            .join(tCommon("delimiter")),
        valueOptions: enumOptions.servingTemperatures,
        renderCell: ({
          row: { recommendedServingTemperatureLevel, servingTemperatures },
        }: GridRenderCellParams<MenuItem>) =>
          servingTemperatures.length ? (
            <ChipsStack direction="row">
              {servingTemperatures.map((value) => (
                <Chip
                  color={SERVING_TEMPERATURE_COLOR_MAP[value]}
                  key={value}
                  label={
                    recommendedServingTemperatureLevel &&
                    SERVING_TEMPERATURE_OF_LEVEL[
                      recommendedServingTemperatureLevel
                    ] === value
                      ? `${tMenus(`items.servingTemperatures.options.${value}`)}${tCommon("parenthesisOpen")}${tOrder("menuItem.recommended")}${tCommon("colon")}${tOrder(`menuItem.servingTemperatureLevels.${recommendedServingTemperatureLevel}`)}${tCommon("parenthesisClose")}`
                      : tMenus(`items.servingTemperatures.options.${value}`)
                  }
                  size="small"
                  variant="outlined"
                />
              ))}
            </ChipsStack>
          ) : (
            <EmptyCell />
          ),
      },
      {
        field: "sweetness",
        filterOperators: enumFilterOperators,
        headerName: tMenus("items.sweetness.label"),
        renderCell: ({
          row: { fixedSweetnessLevel, recommendedSweetnessLevel, sweetness },
        }: GridRenderCellParams<MenuItem>) =>
          sweetness === "NotApplicable" ? (
            <EmptyCell />
          ) : (
            <Chip
              color={SWEETNESS_COLOR_MAP[sweetness]}
              label={
                sweetness === "Fixed" && fixedSweetnessLevel
                  ? `${tMenus("items.sweetness.options.Fixed")}${tCommon("parenthesisOpen")}${tOrder(`menuItem.sweetnessLevels.${fixedSweetnessLevel}`)}${tCommon("parenthesisClose")}`
                  : sweetness === "Adjustable" && recommendedSweetnessLevel
                    ? `${tMenus("items.sweetness.options.Adjustable")}${tCommon("parenthesisOpen")}${tOrder("menuItem.recommended")}${tCommon("colon")}${tOrder(`menuItem.sweetnessLevels.${recommendedSweetnessLevel}`)}${tCommon("parenthesisClose")}`
                    : tMenus(`items.sweetness.options.${sweetness}`)
              }
              size="small"
              variant="outlined"
            />
          ),
        type: "singleSelect",
        valueOptions: enumOptions.sweetness,
      },
      {
        description: tMenus("items.labels.description"),
        field: "labels",
        filterable: false,
        headerName: tMenus("items.labels.label"),
        renderCell: ({ row }: GridRenderCellParams<MenuItem>) => (
          <MenuLabelsCell item={row} />
        ),
        sortable: false,
        valueFormatter: () => "",
      },
      {
        field: "price",
        filterOperators: numberFilterOperators,
        headerName: tMenus("items.offers.price.label"),
        renderCell: renderEmptyableCell,
        valueGetter: (_value: unknown, { offer }: MenuItem) =>
          offer
            ? offer.price == null
              ? tMenus("listings.followBrandPrice")
              : formatMoney(Number(offer.price), offer.priceCurrency)
            : "",
      },
      {
        field: "availability",
        filterOperators: enumFilterOperators,
        headerName: tMenus("availability.label"),
        renderCell: ({ row: { offer } }: GridRenderCellParams<MenuItem>) =>
          offer?.availability ? (
            <Chip
              color={ITEM_AVAILABILITY_COLOR_MAP[offer.availability]}
              label={
                offer.autoSoldOut && offer.availability === "SoldOut"
                  ? tMenus("availability.autoSoldOut")
                  : tMenus(`availability.options.${offer.availability}`)
              }
              size="small"
              variant="outlined"
            />
          ) : (
            <EmptyCell />
          ),
        type: "singleSelect",
        valueGetter: (_value: unknown, { offer }: MenuItem) =>
          offer?.availability,
        valueOptions: enumOptions.availability,
      },
      {
        field: "availableModes",
        filterOperators: enumFilterOperators,
        headerName: tMenus("availableModes.label"),
        // 陣列欄位沒有可解釋的排序,後端也不接受
        sortable: false,
        type: "singleSelect",
        valueFormatter: (value: MenuItem["availableModes"]) =>
          orderModeValues
            .filter((mode) => value.includes(mode))
            .map((mode) => tOrder(`mode.${mode}.label`))
            .join(tCommon("delimiter")),
        valueOptions: enumOptions.availableModes,
        renderCell: ({
          row: { availableModes },
        }: GridRenderCellParams<MenuItem>) => (
          <ChipsStack direction="row">
            {orderModeValues
              .filter((mode) => availableModes.includes(mode))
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
      },
      {
        field: "inventoryLevel",
        filterOperators: numberFilterOperators,
        headerName: `${tMenus("items.offers.inventoryLevel.value.label")} ${tCommon("optional")}`,
        renderCell: renderEmptyableCell,
        valueGetter: (_value: unknown, { offer }: MenuItem) =>
          [
            offer?.inventoryLevel?.value == null
              ? ""
              : offer.dailyLimit == null
                ? format.number(offer.inventoryLevel.value)
                : `${format.number(offer.inventoryLevel.value)} / ${format.number(offer.dailyLimit)}`,
            offer?.inventoryLevel?.unitText,
          ]
            .join(" ")
            .trim(),
      },
      {
        field: "eligibleQuantity",
        filterable: false,
        headerName: `${tMenus("items.offers.eligibleQuantity.maxValue.label")} ${tCommon("optional")}`,
        renderCell: renderEmptyableCell,
        sortable: false,
        valueGetter: (_value: unknown, { offer }: MenuItem) =>
          offer?.eligibleQuantity == null
            ? ""
            : format.number(offer.eligibleQuantity.maxValue),
      },
      {
        field: "deliveryLeadTimeMinutes",
        filterOperators: numberFilterOperators,
        headerName: `${tMenus("items.offers.deliveryLeadTimeMinutes.label")} ${tCommon("optional")}`,
        renderCell: renderEmptyableCell,
        valueGetter: (_value: unknown, { offer }: MenuItem) =>
          offer?.deliveryLeadTimeMinutes == null
            ? ""
            : `${format.number(offer.deliveryLeadTimeMinutes)} ${tMenus("items.offers.deliveryLeadTimeMinutes.unit")}`,
      },
      ...(medianPrepMinutesOf
        ? [
            {
              description: tMenus("items.observedPrepMinutes.description"),
              field: "observedPrepMinutes",
              filterable: false,
              headerName: tMenus("items.observedPrepMinutes.label"),
              renderCell: renderEmptyableCell,
              sortable: false,
              valueGetter: (_value: unknown, { id }: MenuItem) => {
                const minutes = medianPrepMinutesOf.get(id);

                return minutes == null
                  ? ""
                  : `${format.number(minutes)} ${tMenus("items.offers.deliveryLeadTimeMinutes.unit")}`;
              },
            },
          ]
        : []),
      {
        field: "priceSpecification",
        filterOperators: numberFilterOperators,
        headerName: `${tMenus("items.offers.priceSpecification.price.label")} ${tCommon("optional")}`,
        renderCell: renderEmptyableCell,
        valueGetter: (_value: unknown, { offer }: MenuItem) =>
          offer?.priceSpecification?.price == null
            ? ""
            : formatMoney(
                Number(offer.priceSpecification.price),
                offer.priceCurrency,
              ),
      },
      {
        field: "priceSpecificationValidFrom",
        filterOperators: dateFilterOperators,
        headerName: `${tMenus("items.offers.priceSpecification.validFrom.label")} ${tCommon("optional")}`,
        renderCell: renderEmptyableCell,
        valueFormatter: (value?: string | null) =>
          value ? format.dateTime(new Date(value), "date") : "",
        valueGetter: (_value: unknown, { offer }: MenuItem) =>
          offer?.priceSpecification?.validFrom,
      },
      {
        field: "priceSpecificationValidThrough",
        filterOperators: dateFilterOperators,
        headerName: `${tMenus("items.offers.priceSpecification.validThrough.label")} ${tCommon("optional")}`,
        renderCell: renderEmptyableCell,
        valueFormatter: (value?: string | null) =>
          value ? format.dateTime(new Date(value), "date") : "",
        valueGetter: (_value: unknown, { offer }: MenuItem) =>
          offer?.priceSpecification?.validThrough,
      },
      {
        field: "createdAt",
        filterOperators: dateFilterOperators,
        headerName: tMenus("createdAt"),
        valueFormatter: (value: string) =>
          format.dateTime(new Date(value), "short"),
      },
      {
        field: "updatedAt",
        filterOperators: dateFilterOperators,
        headerName: tMenus("updatedAt"),
        valueFormatter: (value: string) =>
          format.dateTime(new Date(value), "short"),
      },
    ],
    [
      canUpdateAvailability,
      canUpdateItem,
      canViewAuditLog,
      canWrite,
      dateFilterOperators,
      enumFilterOperators,
      enumOptions,
      format,
      formatMoney,
      handleManageItem,
      handleUpdateItem,
      hasUpdatableItem,
      locale,
      medianPrepMinutesOf,
      numberFilterOperators,
      stringFilterOperators,
      tCommon,
      tMenus,
      tOrder,
    ],
  );

  return (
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
  );
};

export default MenusMenuIdSectionId;
