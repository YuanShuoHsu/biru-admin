"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import { enqueueSnackbar } from "notistack";
import { useCallback, useMemo, useState } from "react";
import useSWR from "swr";

import MenuLabelsCell from "@/app/[locale]/(app)/(dashboard)/menus/MenuLabelsCell";
import UpdateListingDialog from "@/app/[locale]/(app)/(dashboard)/menus/UpdateListingDialog";

import AuditLogButton from "@/components/AuditLogButton";
import DataGrid from "@/components/DataGrid";
import EmptyCell, { renderEmptyableCell } from "@/components/EmptyCell";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";
import { ITEM_AVAILABILITY_COLOR_MAP } from "@/constants/itemAvailability";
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

import { apiClient } from "@/lib/api-client";

import { AddBusiness, Edit, SoupKitchen } from "@mui/icons-material";
import {
  Box,
  Chip,
  IconButton,
  Stack,
  styled,
  Switch,
  Tooltip,
} from "@mui/material";
import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";
import { useGridApiRef } from "@mui/x-data-grid";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  StoreCatalogItem,
  StoreCatalogItemFilterField,
  StoreCatalogItemListResponse,
  StoreCatalogItemSortField,
} from "@/types/catalog";
import type { FilterOperator, SortDirection } from "@/types/dataGrid";
import type { MenuItem } from "@/types/menus";
import type { PrepTimeResponse } from "@/types/orders";
import type { Organization } from "@/types/organizations";

import { getDataGridSearchParams } from "@/utils/dataGrid";
import { getMenuEnumOptions } from "@/utils/enumOptions";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";
import { getHref } from "@/utils/href";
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

const AvailabilityStack = styled(Stack)({
  alignItems: "center",
  height: "100%",
});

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

interface MenusListingsProps {
  canCreate?: boolean;
  canEditPrice?: boolean;
  canUpdateAvailability?: boolean;
  canViewAuditLog?: boolean;
  canViewRecipe?: boolean;
  canWrite?: boolean;
  filterField?: StoreCatalogItemFilterField;
  filterOperator?: FilterOperator;
  filterValue?: string;
  loading?: boolean;
  organization?: Organization;
  page?: number;
  pageSize?: number;
  prepTimes?: PrepTimeResponse[];
  quickFilterValue?: string;
  rowCount?: number;
  rows?: StoreCatalogItem[];
  sortBy?: StoreCatalogItemSortField;
  sortDirection?: SortDirection;
}

const MenusListings = ({
  canCreate = false,
  canEditPrice = false,
  canUpdateAvailability = false,
  canViewAuditLog = false,
  canViewRecipe = false,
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
  sortBy,
  sortDirection,
}: MenusListingsProps) => {
  const openingHours = organization?.openingHours ?? "";
  const organizationSlug = organization?.slug ?? "";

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

  const [pendingOfferId, setPendingOfferId] = useState<string | null>(null);

  const booleanFilterOperators = useBooleanFilterOperators();
  const dateFilterOperators = useDateFilterOperators();
  const enumFilterOperators = useEnumFilterOperators();
  const numberFilterOperators = useNumberFilterOperators();
  const stringFilterOperators = useStringFilterOperators();

  const format = useFormatter();

  const formatMoney = useFormatMoney();

  const apiRef = useGridApiRef();

  const locale = useLocale();

  const tCatalog = useTranslations("catalog");
  const tCommon = useTranslations("common");
  const tInventory = useTranslations("inventory");
  const tMenus = useTranslations("menus");
  const tOrder = useTranslations("order");

  const enumOptions = useMemo(
    () => getMenuEnumOptions(tCatalog, tMenus, tOrder),
    [tCatalog, tMenus, tOrder],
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
      `/api/organizations/${organizationSlug}/catalog`,
      filterModel.items[0]?.field,
      filterModel.items[0]?.operator,
      filterModel.items[0]?.value,
      filterModel.quickFilterValues,
      paginationModel.page,
      paginationModel.pageSize,
      sortModel,
    ],
    async () => {
      return fetcher<StoreCatalogItemListResponse>(
        `/api/organizations/${organizationSlug}/catalog?${getDataGridSearchParams(paginationModel, filterModel, sortModel, enumOptions)}`,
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

  const canUpdateListing = useCallback(
    ({ listing }: StoreCatalogItem) =>
      !!listing &&
      (canWrite ||
        (canUpdateAvailability &&
          !!listing.offer &&
          listing.offer.availability !== "Discontinued")),
    [canUpdateAvailability, canWrite],
  );

  const canCreateListing = useCallback(
    ({ discontinued, listing }: StoreCatalogItem) =>
      canCreate && !listing && !discontinued,
    [canCreate],
  );

  const hasActions = useMemo(
    () =>
      rows.some(
        (row) =>
          canCreateListing(row) ||
          canUpdateListing(row) ||
          (!!row.listing && (canViewAuditLog || canViewRecipe)),
      ),
    [canCreateListing, canUpdateListing, canViewAuditLog, canViewRecipe, rows],
  );

  const handleCreateListing = useCallback(
    (catalogItem: StoreCatalogItem) =>
      setDialog({
        content: (
          <UpdateListingDialog
            canEditPrice={canEditPrice}
            canWrite={canWrite}
            catalogItem={catalogItem}
            mutate={mutate}
            openingHours={openingHours}
          />
        ),
        formId: "update-listing-form",
        open: true,
        title: tMenus("listings.actions.createListing.title"),
      }),
    [canEditPrice, canWrite, mutate, openingHours, setDialog, tMenus],
  );

  const handleUpdateListing = useCallback(
    async (catalogItem: StoreCatalogItem, menuItemId: string) => {
      try {
        // 門市目錄只帶 offer，點餐模式與工作站要從上架列詳情取得
        const item = await fetcher<MenuItem>(`/api/menu-items/${menuItemId}`);

        setDialog({
          content: (
            <UpdateListingDialog
              canEditPrice={canEditPrice}
              canWrite={canWrite}
              catalogItem={catalogItem}
              item={item}
              mutate={mutate}
              openingHours={openingHours}
            />
          ),
          formId: "update-listing-form",
          open: true,
          title: tMenus("listings.actions.updateListing.title"),
        });
      } catch (error) {
        enqueueSnackbar(getErrorMessage(error), { variant: "error" });
      }
    },
    [canEditPrice, canWrite, mutate, openingHours, setDialog, tMenus],
  );

  const handleToggleAvailability = useCallback(
    async ({ listing, name }: StoreCatalogItem) => {
      if (!listing?.offer) return;

      const availability =
        listing.offer.availability === "InStock" ? "SoldOut" : "InStock";

      setPendingOfferId(listing.offer.id);

      try {
        await apiClient.PATCH("/api/offers/{offerId}/availability", {
          params: { path: { offerId: listing.offer.id } },
          body: { availability },
        });

        enqueueSnackbar(
          tMenus("listings.actions.toggleAvailability.success", {
            availability: tMenus(`availability.options.${availability}`),
            name: localize(name, locale),
          }),
          { variant: "success" },
        );
      } catch (error) {
        enqueueSnackbar(getErrorMessage(error), { variant: "error" });
      } finally {
        await mutate();
        setPendingOfferId(null);
      }
    },
    [locale, mutate, tMenus],
  );

  const columns = useMemo<GridColDef[]>(
    () => [
      ...(hasActions
        ? [
            {
              disableColumnMenu: true,
              disableExport: true,
              field: "actions",
              filterable: false,
              headerName: tMenus("listings.actions.label"),
              renderCell: ({ row }: GridRenderCellParams<StoreCatalogItem>) => (
                <ActionsStack direction="row">
                  {canCreateListing(row) ? (
                    <Tooltip
                      title={tMenus("listings.actions.createListing.title")}
                    >
                      <IconButton
                        onClick={(event) => {
                          event.stopPropagation();

                          handleCreateListing(row);
                        }}
                        size="small"
                      >
                        <AddBusiness fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  ) : (
                    <Tooltip
                      title={tMenus("listings.actions.updateListing.title")}
                    >
                      <StyledIconButton
                        onClick={(event) => {
                          event.stopPropagation();

                          if (row.listing && canUpdateListing(row))
                            handleUpdateListing(row, row.listing.menuItemId);
                        }}
                        size="small"
                        visible={canUpdateListing(row)}
                      >
                        <Edit fontSize="small" />
                      </StyledIconButton>
                    </Tooltip>
                  )}
                  {canViewRecipe && row.listing && (
                    <Tooltip title={tInventory("recipes.label")}>
                      <IconButton
                        href={getHref(
                          `/menus/listings/${row.listing.menuItemId}/ingredients`,
                          { organization: organizationSlug },
                        )}
                        size="small"
                      >
                        <SoupKitchen fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  )}
                  {canViewAuditLog && row.listing && (
                    <AuditLogButton resourceId={row.listing.menuItemId} />
                  )}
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
        valueGetter: (_value: unknown, row: StoreCatalogItem) =>
          localize(row.name, locale),
      },
      {
        field: "availability",
        filterOperators: enumFilterOperators,
        headerName: tMenus("availability.label"),
        renderCell: ({ row }: GridRenderCellParams<StoreCatalogItem>) => {
          const offer = row.listing?.offer;
          if (!offer?.availability) return <EmptyCell />;

          return (
            <AvailabilityStack direction="row">
              {canUpdateAvailability &&
                offer.availability !== "Discontinued" && (
                  <Switch
                    checked={offer.availability === "InStock"}
                    color="success"
                    disabled={pendingOfferId === offer.id}
                    onChange={() => void handleToggleAvailability(row)}
                    size="small"
                    slotProps={{
                      input: {
                        "aria-label": tMenus(
                          "listings.actions.toggleAvailability.label",
                          { name: localize(row.name, locale) },
                        ),
                      },
                    }}
                  />
                )}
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
            </AvailabilityStack>
          );
        },
        type: "singleSelect",
        valueGetter: (_value: unknown, { listing }: StoreCatalogItem) =>
          listing?.offer?.availability,
        valueOptions: enumOptions.availability,
      },
      {
        field: "catalogSectionName",
        filterOperators: stringFilterOperators,
        headerName: tMenus("sections.label"),
        renderCell: renderEmptyableCell,
        valueGetter: (_value: unknown, row: StoreCatalogItem) =>
          localize(row.catalogSectionName, locale),
      },
      {
        field: "listed",
        filterOperators: booleanFilterOperators,
        headerName: tMenus("listings.listed.label"),
        renderCell: ({
          row,
          value,
        }: GridRenderCellParams<StoreCatalogItem>) => (
          <Chip
            color={
              value
                ? row.discontinued || row.catalogSectionHidden
                  ? "warning"
                  : "success"
                : "default"
            }
            label={tMenus(
              value
                ? row.discontinued
                  ? "listings.listed.discontinued"
                  : row.catalogSectionHidden
                    ? "listings.listed.sectionHidden"
                    : "listings.listed.options.true"
                : "listings.listed.options.false",
            )}
            size="small"
            variant="outlined"
          />
        ),
        valueGetter: (_value: unknown, { listing }: StoreCatalogItem) =>
          !!listing?.listed,
      },
      {
        description: tMenus("items.labels.description"),
        field: "labels",
        filterable: false,
        headerName: tMenus("items.labels.label"),
        renderCell: ({ row }: GridRenderCellParams<StoreCatalogItem>) => (
          <MenuLabelsCell item={row} />
        ),
        sortable: false,
      },
      {
        field: "price",
        filterOperators: numberFilterOperators,
        headerName: tMenus("items.offers.price.label"),
        renderCell: renderEmptyableCell,
        valueGetter: (_value: unknown, { listing }: StoreCatalogItem) =>
          listing?.offer
            ? listing.offer.price == null
              ? tMenus("listings.followBrandPrice")
              : formatMoney(
                  Number(listing.offer.price),
                  listing.offer.priceCurrency,
                )
            : "",
      },
      {
        field: "priceSpecification",
        filterable: false,
        headerName: `${tMenus("items.offers.priceSpecification.price.label")} ${tCommon("optional")}`,
        renderCell: renderEmptyableCell,
        sortable: false,
        valueGetter: (_value: unknown, { listing }: StoreCatalogItem) => {
          if (listing?.offer?.priceSpecification?.price == null) return "";

          const price = formatMoney(
            Number(listing.offer.priceSpecification.price),
            listing.offer.priceCurrency,
          );

          return listing.promoPriceIgnored
            ? tMenus("listings.promoPriceIgnored", { price })
            : price;
        },
      },
      {
        field: "priceSpecificationValidFrom",
        filterable: false,
        headerName: `${tMenus("items.offers.priceSpecification.validFrom.label")} ${tCommon("optional")}`,
        renderCell: renderEmptyableCell,
        sortable: false,
        valueFormatter: (value?: string | null) =>
          value ? format.dateTime(new Date(value), "date") : "",
        valueGetter: (_value: unknown, { listing }: StoreCatalogItem) =>
          listing?.offer?.priceSpecification?.validFrom,
      },
      {
        field: "priceSpecificationValidThrough",
        filterable: false,
        headerName: `${tMenus("items.offers.priceSpecification.validThrough.label")} ${tCommon("optional")}`,
        renderCell: renderEmptyableCell,
        sortable: false,
        valueFormatter: (value?: string | null) =>
          value ? format.dateTime(new Date(value), "date") : "",
        valueGetter: (_value: unknown, { listing }: StoreCatalogItem) =>
          listing?.offer?.priceSpecification?.validThrough,
      },
      {
        field: "inventoryLevel",
        filterable: false,
        headerName: `${tMenus("items.offers.inventoryLevel.value.label")} ${tCommon("optional")}`,
        renderCell: renderEmptyableCell,
        sortable: false,
        valueGetter: (_value: unknown, { listing }: StoreCatalogItem) =>
          [
            listing?.offer?.inventoryLevel?.value == null
              ? ""
              : listing.offer.dailyLimit == null
                ? format.number(listing.offer.inventoryLevel.value)
                : `${format.number(listing.offer.inventoryLevel.value)} / ${format.number(listing.offer.dailyLimit)}`,
            listing?.offer?.inventoryLevel?.unitText,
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
        valueGetter: (_value: unknown, { listing }: StoreCatalogItem) =>
          listing?.offer?.eligibleQuantity == null
            ? ""
            : format.number(listing.offer.eligibleQuantity.maxValue),
      },
      {
        field: "deliveryLeadTimeMinutes",
        filterable: false,
        headerName: `${tMenus("items.offers.deliveryLeadTimeMinutes.label")} ${tCommon("optional")}`,
        renderCell: renderEmptyableCell,
        sortable: false,
        valueGetter: (_value: unknown, { listing }: StoreCatalogItem) =>
          listing?.offer?.deliveryLeadTimeMinutes == null
            ? ""
            : `${format.number(listing.offer.deliveryLeadTimeMinutes)} ${tMenus("items.offers.deliveryLeadTimeMinutes.unit")}`,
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
              valueGetter: (_value: unknown, { listing }: StoreCatalogItem) => {
                const minutes =
                  listing && medianPrepMinutesOf.get(listing.menuItemId);

                return minutes == null
                  ? ""
                  : `${format.number(minutes)} ${tMenus("items.offers.deliveryLeadTimeMinutes.unit")}`;
              },
            },
          ]
        : []),
      {
        field: "suggestedPrice",
        filterOperators: numberFilterOperators,
        headerName: `${tCatalog("items.suggestedPrice.label")} ${tCommon("optional")}`,
        renderCell: renderEmptyableCell,
        valueGetter: (value: StoreCatalogItem["suggestedPrice"]) =>
          value == null ? "" : format.number(Number(value)),
      },
      {
        field: "exclusive",
        filterOperators: booleanFilterOperators,
        headerName: tCatalog("sections.scope.label"),
        valueFormatter: (value: boolean) =>
          tCatalog(value ? "sections.scope.exclusive" : "sections.scope.brand"),
        valueGetter: (_value: unknown, row: StoreCatalogItem) =>
          row.ownerOrganizationId !== null,
      },
      {
        field: "discontinued",
        filterOperators: booleanFilterOperators,
        headerName: tCatalog("items.discontinued.status"),
        valueFormatter: (value: boolean) =>
          tCatalog(`items.discontinued.options.${value}`),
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
      booleanFilterOperators,
      canCreateListing,
      canUpdateAvailability,
      canUpdateListing,
      canViewAuditLog,
      canViewRecipe,
      dateFilterOperators,
      enumFilterOperators,
      enumOptions,
      format,
      formatMoney,
      handleCreateListing,
      handleToggleAvailability,
      handleUpdateListing,
      hasActions,
      locale,
      medianPrepMinutesOf,
      numberFilterOperators,
      organizationSlug,
      pendingOfferId,
      stringFilterOperators,
      tCatalog,
      tCommon,
      tInventory,
      tMenus,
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

export default MenusListings;
