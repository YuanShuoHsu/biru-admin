"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { enqueueSnackbar } from "notistack";
import { useCallback, useMemo, useState } from "react";
import useSWR from "swr";

import IngredientBatchDialog from "./IngredientBatchDialog";
import IngredientDialog from "./IngredientDialog";
import IngredientWasteDialog from "./IngredientWasteDialog";
import ProductWasteDialog from "./ProductWasteDialog";
import StockCell from "../../StockCell";

import AuditLogButton from "@/components/AuditLogButton";
import DataGrid from "@/components/DataGrid";
import EmptyCell, { renderEmptyableCell } from "@/components/EmptyCell";
import ImportCsvDialog from "@/components/ImportCsvDialog";
import { DragHandle, Sortable } from "@/components/Sortable";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";
import {
  DEFAULT_PAGE_SIZE,
  DEFAULT_PAGINATION_QUERY,
  getPageSizeOptions,
} from "@/constants/pagination";

import { arrayMove } from "@dnd-kit/helpers";
import { DragDropProvider, type DragEndEvent } from "@dnd-kit/react";
import { isSortableOperation } from "@dnd-kit/react/sortable";

import { useDataGridQueryState } from "@/hooks/useDataGridQueryState";
import {
  useDateFilterOperators,
  useNumberFilterOperators,
  useStringFilterOperators,
} from "@/hooks/useFilterOperators";
import { useFormatMoney } from "@/hooks/useFormatMoney";
import { useRowSelection } from "@/hooks/useRowSelection";
import { useUpdateQuery } from "@/hooks/useUpdateQuery";

import { useRouter } from "@/i18n/navigation";

import {
  Add,
  Cancel,
  Delete,
  DeleteSweep,
  Edit,
  Error as ErrorIcon,
  Inventory2,
  PriceChange,
  Save,
  Sort,
  SoupKitchen,
  SwapVert,
  UploadFile,
  Warning,
} from "@mui/icons-material";
import {
  Box,
  Button,
  Chip,
  DialogContentText,
  IconButton,
  Link,
  List,
  ListItem,
  ListItemText,
  Stack,
  styled,
  Tooltip,
} from "@mui/material";
import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";
import { useGridApiRef } from "@mui/x-data-grid";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  FilterOperator,
  SortDirection,
  ToolbarMode,
} from "@/types/dataGrid";
import type {
  BatchSuggestion,
  Ingredient,
  IngredientFilterField,
  IngredientListResponse,
  IngredientSortField,
} from "@/types/inventory";
import type { Organization } from "@/types/organizations";

import { getDataGridSearchParams, isFilteredOrSorted } from "@/utils/dataGrid";
import { getIngredientEnumOptions } from "@/utils/enumOptions";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";
import {
  formatPackagePrice,
  formatPackageQuantity,
  formatUnitPrice,
} from "@/utils/ingredients";
import { localize } from "@/utils/locale";

const ConfirmStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
}));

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

const StockStack = styled(Stack, {
  shouldForwardProp: (prop) => prop !== "isLowStock" && prop !== "isOutOfStock",
})<{ isLowStock: boolean; isOutOfStock: boolean }>(
  ({ isLowStock, isOutOfStock, theme }) => ({
    height: "100%",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: theme.spacing(1),

    ...(isLowStock && {
      color: theme.vars.palette.warning.main,
    }),
    ...(isOutOfStock && {
      color: theme.vars.palette.error.main,
    }),
  }),
);

const NameStack = styled(Stack)(({ theme }) => ({
  height: "100%",
  alignItems: "center",
  gap: theme.spacing(1),
}));

const ToolbarStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(2),
}));

interface IngredientsProps {
  loading?: boolean;
  organization?: Organization;
  canRecordTransaction?: boolean;
  canViewAuditLog?: boolean;
  canViewPurchasing?: boolean;
  canWrite?: boolean;
  filterField?: IngredientFilterField;
  filterOperator?: FilterOperator;
  filterValue?: string;
  labelsMissing?: boolean;
  lowStock?: boolean;
  page?: number;
  pageSize?: number;
  quickFilterValue?: string;
  rowCount?: number;
  rows?: Ingredient[];
  sortBy?: IngredientSortField;
  sortDirection?: SortDirection;
}

const Ingredients = ({
  canRecordTransaction = false,
  canViewAuditLog = false,
  canViewPurchasing = false,
  canWrite = false,
  filterField,
  filterOperator,
  filterValue,
  labelsMissing: initialLabelsMissing = false,
  loading = false,
  lowStock: initialLowStock = false,
  organization: currentOrganization,
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
  quickFilterValue,
  rowCount: initialRowCount = 0,
  rows: initialRows = [],
  sortBy,
  sortDirection,
}: IngredientsProps) => {
  const currency = currentOrganization?.currency ?? "";
  const organizationId = currentOrganization?.id ?? "";
  const organizationSlug = currentOrganization?.slug ?? "";

  const [labelsMissing, setLabelsMissing] = useState(initialLabelsMissing);
  const [lowStock, setLowStock] = useState(initialLowStock);
  const [toolbarMode, setToolbarMode] = useState<ToolbarMode>(null);
  const isReorderMode = toolbarMode === "reorder";
  const isSelectMode = toolbarMode === "select";
  const [draftRows, setDraftRows] = useState<Ingredient[] | null>(null);
  const {
    filterModel,
    handleFilterModelChange,
    handlePaginationModelChange,
    handleSortModelChange,
    paginationModel,
    setPaginationModel,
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
  const numberFilterOperators = useNumberFilterOperators();
  const stringFilterOperators = useStringFilterOperators();

  const format = useFormatter();

  const formatMoney = useFormatMoney();

  const apiRef = useGridApiRef();

  const locale = useLocale();

  const router = useRouter();
  const searchParams = useSearchParams();
  const organization = searchParams.get("organization");

  const tCommon = useTranslations("common");
  const tInventory = useTranslations("inventory");

  const updateQuery = useUpdateQuery();

  const enumOptions = useMemo(
    () => getIngredientEnumOptions(tInventory),
    [tInventory],
  );

  const {
    data: { data: fetchedRows, total: rowCount } = {
      data: initialRows,
      total: initialRowCount,
    },
    mutate,
    isValidating,
  } = useSWR(
    !loading && [
      `/api/organizations/${organizationSlug}/ingredients`,
      filterModel.items[0]?.field,
      filterModel.items[0]?.operator,
      filterModel.items[0]?.value,
      filterModel.quickFilterValues,
      paginationModel.page,
      paginationModel.pageSize,
      sortModel,
      labelsMissing,
      lowStock,
    ],
    async () => {
      const params = getDataGridSearchParams(
        paginationModel,
        filterModel,
        sortModel,
        enumOptions,
      );

      if (labelsMissing) params.set("labelsMissing", "true");
      if (lowStock) params.set("lowStock", "true");

      return fetcher<IngredientListResponse>(
        `/api/organizations/${organizationSlug}/ingredients?${params}`,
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

  // 不和製作批次對話框共用 key：共用時對話框的請求會被列表的請求合併，onSuccess 不觸發而無法預帶產量
  const { data: batchSuggestions, mutate: mutateBatchSuggestions } = useSWR(
    canRecordTransaction &&
      !loading && [
        `/api/organizations/${organizationSlug}/inventory/batch-suggestions`,
        "ingredients",
      ],
    ([url]) => fetcher<BatchSuggestion[]>(url),
  );

  const refreshIngredients = useCallback(() => {
    void mutate();
    void mutateBatchSuggestions();
  }, [mutate, mutateBatchSuggestions]);

  const findBatchSuggestion = useCallback(
    (row: Ingredient) =>
      batchSuggestions?.find(({ ingredientId }) => ingredientId === row.id),
    [batchSuggestions],
  );

  const rows = draftRows ?? fetchedRows;
  const hasReorderChanges = rows.some(
    ({ id }, index) => id !== fetchedRows[index]?.id,
  );

  const {
    clearRowSelection,
    hasSelectableRows,
    rowSelectionProps,
    selectedRows,
  } = useRowSelection({ enabled: isSelectMode, rows });

  const handleToggleLowStock = useCallback(() => {
    const next = !lowStock;

    setLowStock(next);
    setPaginationModel((previous) => ({ ...previous, page: 0 }));

    updateQuery({ lowStock: next ? "true" : "", page: "1" });
  }, [lowStock, setPaginationModel, updateQuery]);

  const handleToggleLabelsMissing = useCallback(() => {
    const next = !labelsMissing;

    setLabelsMissing(next);
    setPaginationModel((previous) => ({ ...previous, page: 0 }));

    updateQuery({ labelsMissing: next ? "true" : "", page: "1" });
  }, [labelsMissing, setPaginationModel, updateQuery]);

  const isReorderDisabled =
    rowCount < 2 ||
    labelsMissing ||
    lowStock ||
    isFilteredOrSorted(filterModel, sortModel);

  const handleEnterReorderMode = useCallback(() => {
    setDraftRows(rows);
    setToolbarMode("reorder");

    setTimeout(() => apiRef.current?.autosizeColumns(autosizeOptions), 0);
  }, [apiRef, rows]);

  const handleSaveReorder = useCallback(() => {
    setDialog({
      content: (
        <DialogContentText>
          {tInventory.rich(
            "ingredients.actions.reorderIngredient.save.confirm",
            { bold: (chunks) => <strong>{chunks}</strong> },
          )}
        </DialogContentText>
      ),
      onConfirm: async () => {
        try {
          await fetcher(
            `/api/organizations/${organizationSlug}/ingredients/reorder`,
            {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                ids: rows.map(({ id }) => id),
              }),
            },
          );

          mutate({ data: rows, total: rowCount });
          setDraftRows(null);
          setToolbarMode(null);

          setTimeout(() => apiRef.current?.autosizeColumns(autosizeOptions), 0);

          enqueueSnackbar(
            tInventory("ingredients.actions.reorderIngredient.save.success"),
            { variant: "success" },
          );
        } catch (error) {
          enqueueSnackbar(getErrorMessage(error), { variant: "error" });
        }
      },
      open: true,
      title: tInventory("ingredients.actions.reorderIngredient.save.label"),
    });
  }, [apiRef, mutate, organizationSlug, rowCount, rows, setDialog, tInventory]);

  const handleCancelReorder = useCallback(() => {
    setDraftRows(null);
    setToolbarMode(null);
  }, []);

  const handleDragEnd = ({ operation }: DragEndEvent) => {
    if (!isSortableOperation(operation)) return;

    const { canceled, source } = operation;
    if (canceled || !source) return;

    const fromIndex = source.initialIndex;
    const toIndex = source.index;
    if (fromIndex === toIndex) return;

    setDraftRows(arrayMove(rows, fromIndex, toIndex));
  };

  const handleCreateIngredient = useCallback(() => {
    setDialog({
      content: (
        <IngredientDialog
          canRecordTransaction={canRecordTransaction}
          canViewPurchasing={canViewPurchasing}
          canWrite={canWrite}
          currency={currency}
          ingredient={null}
          mutate={refreshIngredients}
          organizationSlug={organizationSlug}
        />
      ),
      formId: "ingredient-form",
      open: true,
      title: tInventory("ingredients.actions.createIngredient.title"),
    });
  }, [
    canRecordTransaction,
    canViewPurchasing,
    canWrite,
    currency,
    organizationSlug,
    refreshIngredients,
    setDialog,
    tInventory,
  ]);

  const handleImportCsv = useCallback(() => {
    setDialog({
      content: (
        <ImportCsvDialog
          basePath={`/api/organizations/${organizationSlug}/imports`}
          hint={tInventory("imports.hint.ingredients")}
          kind="ingredients"
          mutate={refreshIngredients}
        />
      ),
      formId: "import-csv-form",
      maxWidth: "md",
      open: true,
      title: tCommon("titleWithTarget", {
        target: tInventory("ingredients.label"),
        title: tInventory("imports.title"),
      }),
    });
  }, [organizationSlug, refreshIngredients, setDialog, tCommon, tInventory]);

  const handleUpdateIngredient = useCallback(
    (ingredient: Ingredient) => {
      setDialog({
        content: (
          <IngredientDialog
            canRecordTransaction={canRecordTransaction}
            canViewPurchasing={canViewPurchasing}
            canWrite={canWrite}
            currency={currency}
            ingredient={ingredient}
            mutate={refreshIngredients}
            organizationSlug={organizationSlug}
          />
        ),
        formId: "ingredient-form",
        open: true,
        title: tInventory("ingredients.actions.updateIngredient.title"),
      });
    },
    [
      canRecordTransaction,
      canViewPurchasing,
      canWrite,
      currency,
      organizationSlug,
      refreshIngredients,
      setDialog,
      tInventory,
    ],
  );

  const handleMakeBatch = useCallback(
    (ingredient: Ingredient) => {
      setDialog({
        content: (
          <IngredientBatchDialog
            ingredient={ingredient}
            mutate={refreshIngredients}
            organizationSlug={organizationSlug}
          />
        ),
        formId: "ingredient-batch-form",
        open: true,
        title: tCommon("titleWithTarget", {
          target: localize(ingredient.name, locale),
          title: tInventory("ingredients.actions.makeBatch.title"),
        }),
      });
    },
    [
      locale,
      organizationSlug,
      refreshIngredients,
      setDialog,
      tCommon,
      tInventory,
    ],
  );

  const handleRecordWaste = useCallback(
    (ingredient: Ingredient) => {
      setDialog({
        content: (
          <IngredientWasteDialog
            ingredient={ingredient}
            mutate={refreshIngredients}
          />
        ),
        formId: "ingredient-waste-form",
        open: true,
        title: tCommon("titleWithTarget", {
          target: localize(ingredient.name, locale),
          title: tInventory("ingredients.actions.recordWaste.title"),
        }),
      });
    },
    [locale, refreshIngredients, setDialog, tCommon, tInventory],
  );

  const handleRecordProductWaste = useCallback(() => {
    setDialog({
      content: (
        <ProductWasteDialog
          mutate={refreshIngredients}
          organizationId={organizationId}
          organizationSlug={organizationSlug}
        />
      ),
      formId: "product-waste-form",
      open: true,
      title: tInventory("ingredients.actions.recordProductWaste.title"),
    });
  }, [
    organizationId,
    organizationSlug,
    refreshIngredients,
    setDialog,
    tInventory,
  ]);

  const handleViewTransactions = useCallback(
    ({ id }: Ingredient) => {
      const params = new URLSearchParams({
        ...(organization && { organization }),
        ...DEFAULT_PAGINATION_QUERY,
      });

      router.push(
        `/inventory/ingredients/${id}/transactions?${params.toString()}`,
      );
    },
    [organization, router],
  );

  const handleViewLots = useCallback(
    ({ id }: Ingredient) => {
      const params = new URLSearchParams({
        ...(organization && { organization }),
      });

      router.push(`/inventory/ingredients/${id}/lots?${params.toString()}`);
    },
    [organization, router],
  );

  const handleViewPriceHistory = useCallback(
    ({ id }: Ingredient) => {
      const params = new URLSearchParams({
        ...(organization && { organization }),
        ...DEFAULT_PAGINATION_QUERY,
      });

      router.push(
        `/inventory/ingredients/${id}/price-history?${params.toString()}`,
      );
    },
    [organization, router],
  );

  const handleDeleteIngredient = useCallback(
    ({ id, name }: Ingredient) => {
      const displayName = localize(name, locale);

      setDialog({
        content: (
          <DialogContentText>
            {tInventory.rich("ingredients.actions.deleteIngredient.confirm", {
              bold: (chunks) => <strong>{chunks}</strong>,
              name: displayName,
            })}
          </DialogContentText>
        ),
        onConfirm: async () => {
          try {
            await fetcher(`/api/ingredients/${id}`, { method: "DELETE" });

            enqueueSnackbar(
              tInventory("ingredients.actions.deleteIngredient.success", {
                name: displayName,
              }),
              { variant: "success" },
            );
          } catch (error) {
            enqueueSnackbar(getErrorMessage(error), { variant: "error" });
          }

          mutate();
        },
        open: true,
        title: tInventory("ingredients.actions.deleteIngredient.title"),
      });
    },
    [locale, mutate, setDialog, tInventory],
  );

  const handleEnterBatchDeleteMode = useCallback(() => {
    setToolbarMode("select");
    setTimeout(() => apiRef.current?.autosizeColumns(autosizeOptions), 0);
  }, [apiRef]);

  const handleSubmitBatchDelete = useCallback(() => {
    const count = selectedRows.length;

    setDialog({
      content: (
        <ConfirmStack>
          <DialogContentText>
            {tInventory.rich(
              "ingredients.actions.batchDeleteIngredient.submit.confirm",
              {
                bold: (chunks) => <strong>{chunks}</strong>,
                count,
              },
            )}
          </DialogContentText>
          <List dense disablePadding>
            {selectedRows.map(({ id, name }) => (
              <ListItem disableGutters key={id}>
                <ListItemText primary={localize(name, locale)} />
              </ListItem>
            ))}
          </List>
        </ConfirmStack>
      ),
      onConfirm: async () => {
        try {
          await fetcher(`/api/organizations/${organizationSlug}/ingredients`, {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ids: selectedRows.map(({ id }) => id) }),
          });

          setToolbarMode(null);
          clearRowSelection();

          setTimeout(() => apiRef.current?.autosizeColumns(autosizeOptions), 0);

          enqueueSnackbar(
            tInventory(
              "ingredients.actions.batchDeleteIngredient.submit.success",
              { count },
            ),
            {
              variant: "success",
            },
          );
        } catch (error) {
          enqueueSnackbar(getErrorMessage(error), { variant: "error" });
        }

        mutate();
      },
      open: true,
      title: tInventory(
        "ingredients.actions.batchDeleteIngredient.submit.label",
        { count },
      ),
    });
  }, [
    apiRef,
    clearRowSelection,
    locale,
    mutate,
    organizationSlug,
    selectedRows,
    setDialog,
    tInventory,
  ]);

  const handleCancelBatchDelete = useCallback(() => {
    setToolbarMode(null);
    clearRowSelection();

    setTimeout(() => apiRef.current?.autosizeColumns(autosizeOptions), 0);
  }, [apiRef, clearRowSelection]);

  const columns = useMemo<GridColDef[]>(
    () => [
      ...(isReorderMode
        ? [
            {
              disableColumnMenu: true,
              field: "reorder",
              filterable: false,
              headerName: tInventory("reorder"),
              renderCell: () => <DragHandle />,
              resizable: false,
              sortable: false,
            },
          ]
        : []),
      ...(!toolbarMode
        ? [
            {
              disableColumnMenu: true,
              disableExport: true,
              field: "actions",
              filterable: false,
              headerName: tInventory("ingredients.actions.label"),
              renderCell: ({ row }: GridRenderCellParams<Ingredient>) => (
                <ActionsStack direction="row">
                  <Tooltip
                    title={tInventory(
                      "ingredients.actions.viewTransactions.title",
                    )}
                  >
                    <IconButton
                      onClick={() => handleViewTransactions(row)}
                      size="small"
                    >
                      <SwapVert fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <Tooltip
                    title={tInventory("ingredients.actions.viewLots.title")}
                  >
                    <IconButton
                      onClick={() => handleViewLots(row)}
                      size="small"
                    >
                      <Inventory2 fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  {canViewPurchasing && (
                    <Tooltip
                      title={tInventory(
                        "ingredients.actions.viewPriceHistory.title",
                      )}
                    >
                      <IconButton
                        onClick={() => handleViewPriceHistory(row)}
                        size="small"
                      >
                        <PriceChange fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  )}
                  {canRecordTransaction && row.recipeId && (
                    <Tooltip
                      title={tInventory("ingredients.actions.makeBatch.title")}
                    >
                      <IconButton
                        onClick={() => handleMakeBatch(row)}
                        size="small"
                      >
                        <SoupKitchen fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  )}
                  {canRecordTransaction && !row.unlimitedStock && (
                    <Tooltip
                      title={tInventory(
                        "ingredients.actions.recordWaste.title",
                      )}
                    >
                      <IconButton
                        onClick={() => handleRecordWaste(row)}
                        size="small"
                      >
                        <DeleteSweep fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  )}
                  {(canWrite || canRecordTransaction) && (
                    <Tooltip
                      title={tInventory(
                        "ingredients.actions.updateIngredient.title",
                      )}
                    >
                      <StyledIconButton
                        onClick={() => {
                          if (
                            canWrite ||
                            (!row.unlimitedStock &&
                              (row.packageBaseQuantity || row.recipeId))
                          )
                            handleUpdateIngredient(row);
                        }}
                        size="small"
                        visible={
                          canWrite ||
                          (!row.unlimitedStock &&
                            (!!row.packageBaseQuantity || !!row.recipeId))
                        }
                      >
                        <Edit fontSize="small" />
                      </StyledIconButton>
                    </Tooltip>
                  )}
                  {canViewAuditLog && <AuditLogButton resourceId={row.id} />}
                  {canWrite && (
                    <Tooltip
                      title={tInventory(
                        "ingredients.actions.deleteIngredient.title",
                      )}
                    >
                      <IconButton
                        color="error"
                        onClick={() => handleDeleteIngredient(row)}
                        size="small"
                      >
                        <Delete fontSize="small" />
                      </IconButton>
                    </Tooltip>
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
        headerName: tInventory("ingredients.image.label"),
        renderCell: ({ row, value }: GridRenderCellParams<Ingredient>) =>
          value && (
            <ImageStack>
              <StyledBox>
                <Image
                  alt={localize(row.name, locale)}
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
        headerName: tInventory("ingredients.name.label"),
        renderCell: ({ row, value }: GridRenderCellParams<Ingredient>) => (
          <NameStack direction="row">
            {value}
            {row.recipeId && (
              <Chip
                label={tInventory("ingredients.recipeId.chip")}
                size="small"
              />
            )}
            {row.labelsMissing && (
              <Tooltip title={tInventory("ingredients.labels.missing.hint")}>
                <Chip
                  color="warning"
                  label={tInventory("ingredients.labels.missing.label")}
                  size="small"
                  variant="outlined"
                />
              </Tooltip>
            )}
          </NameStack>
        ),
        valueGetter: (_value: unknown, row: Ingredient) =>
          localize(row.name, locale),
      },
      {
        field: "brand",
        filterOperators: stringFilterOperators,
        headerName: tInventory("ingredients.brand.label"),
        renderCell: renderEmptyableCell,
      },
      ...(canViewPurchasing
        ? [
            {
              field: "price",
              filterable: false,
              headerName: tInventory("ingredients.price.label"),
              renderCell: renderEmptyableCell,
              valueGetter: (_value: unknown, row: Ingredient) =>
                formatPackagePrice(row, {
                  format,
                  formatMoney,
                  tCommon,
                  tInventory,
                }),
            },
          ]
        : []),
      {
        field: "eligibleQuantity",
        filterable: false,
        headerName: tInventory("ingredients.eligibleQuantity.label"),
        renderCell: renderEmptyableCell,
        valueGetter: (_value: unknown, row: Ingredient) =>
          formatPackageQuantity(row, {
            format,
            tCommon,
            tInventory,
          }),
      },
      ...(canViewPurchasing
        ? [
            {
              field: "unitPrice",
              filterable: false,
              headerName: tInventory("ingredients.unitPrice.label"),
              renderCell: renderEmptyableCell,
              valueGetter: (_value: unknown, row: Ingredient) =>
                formatUnitPrice(row, {
                  format,
                  formatMoney,
                  tCommon,
                  tInventory,
                }),
            },
          ]
        : []),
      {
        field: "inventoryLevel",
        filterOperators: numberFilterOperators,
        headerName: tInventory("ingredients.inventoryLevel.label"),
        renderCell: ({ row }: GridRenderCellParams<Ingredient>) => {
          const { inventoryLevel, lowStockThreshold, unlimitedStock } = row;
          if (unlimitedStock)
            return tInventory("ingredients.unlimitedStock.label");

          const level = Number(inventoryLevel);
          const isOutOfStock = level <= 0;
          const isLowStock =
            lowStockThreshold != null && level <= Number(lowStockThreshold);

          return (
            <Tooltip
              title={
                isOutOfStock
                  ? tInventory("ingredients.outOfStock")
                  : isLowStock
                    ? tInventory("ingredients.lowStock")
                    : ""
              }
            >
              <StockStack
                direction="row"
                isLowStock={isLowStock}
                isOutOfStock={isOutOfStock}
              >
                {isOutOfStock ? (
                  <ErrorIcon fontSize="small" />
                ) : (
                  isLowStock && <Warning fontSize="small" />
                )}
                <StockCell ingredient={row} quantity={level} />
              </StockStack>
            </Tooltip>
          );
        },
        type: "number",
      },
      ...(canRecordTransaction
        ? [
            {
              field: "batchSuggestion",
              filterable: false,
              headerName: tInventory("ingredients.batchSuggestion.label"),
              renderCell: ({
                row,
                value,
              }: GridRenderCellParams<Ingredient, string | null>) => {
                if (value) return value;

                const suggestion = findBatchSuggestion(row);
                if (!suggestion?.reason) return <EmptyCell />;

                return (
                  <Tooltip
                    title={tInventory(
                      `ingredients.actions.makeBatch.suggestion.${suggestion.reason}`,
                      { days: suggestion.sampleDays },
                    )}
                  >
                    <span>
                      <EmptyCell />
                    </span>
                  </Tooltip>
                );
              },
              valueGetter: (_value: unknown, row: Ingredient) => {
                const suggestion = findBatchSuggestion(row);

                return !suggestion ||
                  suggestion.reason ||
                  suggestion.suggestedBatches === null
                  ? null
                  : tInventory("ingredients.batchSuggestion.value", {
                      count: suggestion.suggestedBatches,
                    });
              },
              sortable: false,
            },
          ]
        : []),
      {
        field: "lowStockThreshold",
        filterOperators: numberFilterOperators,
        headerName: tInventory("ingredients.lowStockThreshold.label"),
        renderCell: ({ row }: GridRenderCellParams<Ingredient>) =>
          row.unlimitedStock || row.lowStockThreshold == null ? (
            <EmptyCell />
          ) : (
            <StockCell
              ingredient={row}
              quantity={Number(row.lowStockThreshold)}
            />
          ),
        type: "number",
      },
      ...(canViewPurchasing
        ? [
            {
              field: "supplierName",
              filterOperators: stringFilterOperators,
              headerName: tInventory("ingredients.supplierId.label"),
              renderCell: renderEmptyableCell,
            },
            {
              field: "url",
              filterable: false,
              headerName: tInventory("ingredients.url.label"),
              sortable: false,
              renderCell: ({
                row: { url },
              }: GridRenderCellParams<Ingredient>) =>
                url ? (
                  <Link href={url} rel="noopener" target="_blank">
                    {url}
                  </Link>
                ) : (
                  <EmptyCell />
                ),
            },
          ]
        : []),
      {
        field: "note",
        filterOperators: stringFilterOperators,
        headerName: tInventory("ingredients.note.label"),
        maxWidth: 320,
        renderCell: renderEmptyableCell,
      },
      {
        field: "createdAt",
        filterOperators: dateFilterOperators,
        headerName: tInventory("createdAt"),
        valueFormatter: (value: string) =>
          format.dateTime(new Date(value), "short"),
      },
      {
        field: "updatedAt",
        filterOperators: dateFilterOperators,
        headerName: tInventory("updatedAt"),
        valueFormatter: (value: string) =>
          format.dateTime(new Date(value), "short"),
      },
    ],
    [
      canRecordTransaction,
      canViewAuditLog,
      canViewPurchasing,
      canWrite,
      dateFilterOperators,
      findBatchSuggestion,
      format,
      formatMoney,
      handleDeleteIngredient,
      handleMakeBatch,
      handleRecordWaste,
      handleUpdateIngredient,
      handleViewLots,
      handleViewPriceHistory,
      handleViewTransactions,
      isReorderMode,
      locale,
      numberFilterOperators,
      stringFilterOperators,
      tCommon,
      tInventory,
      toolbarMode,
    ],
  );

  return (
    <>
      <ToolbarStack direction="row">
        {!toolbarMode && (
          <>
            <Chip
              color={lowStock ? "primary" : "default"}
              disabled={loading}
              label={tInventory("ingredients.lowStock")}
              onClick={handleToggleLowStock}
              variant={lowStock ? "filled" : "outlined"}
            />
            <Chip
              color={labelsMissing ? "primary" : "default"}
              disabled={loading}
              label={tInventory("ingredients.labels.missing.label")}
              onClick={handleToggleLabelsMissing}
              variant={labelsMissing ? "filled" : "outlined"}
            />
            {canWrite && (
              <>
                <Button
                  onClick={handleCreateIngredient}
                  size="small"
                  startIcon={<Add />}
                  variant="contained"
                >
                  {tInventory("ingredients.actions.createIngredient.title")}
                </Button>
                <Button
                  onClick={handleImportCsv}
                  size="small"
                  startIcon={<UploadFile />}
                  variant="outlined"
                >
                  {tInventory("imports.title")}
                </Button>
                <Button
                  disabled={isReorderDisabled}
                  onClick={handleEnterReorderMode}
                  size="small"
                  startIcon={<Sort />}
                  variant="outlined"
                >
                  {tInventory("ingredients.actions.reorderIngredient.title")}
                </Button>
                <Button
                  disabled={!hasSelectableRows}
                  onClick={handleEnterBatchDeleteMode}
                  size="small"
                  startIcon={<Delete />}
                  variant="outlined"
                >
                  {tInventory(
                    "ingredients.actions.batchDeleteIngredient.title",
                  )}
                </Button>
              </>
            )}
            {canRecordTransaction && (
              <Button
                onClick={handleRecordProductWaste}
                size="small"
                startIcon={<DeleteSweep />}
                variant="outlined"
              >
                {tInventory("ingredients.actions.recordProductWaste.title")}
              </Button>
            )}
          </>
        )}
        {isReorderMode && (
          <>
            <Button
              onClick={handleCancelReorder}
              size="small"
              startIcon={<Cancel />}
              variant="outlined"
            >
              {tInventory("ingredients.actions.reorderIngredient.cancel.label")}
            </Button>
            <Button
              disabled={!hasReorderChanges}
              onClick={handleSaveReorder}
              size="small"
              startIcon={<Save />}
              variant="contained"
            >
              {tInventory("ingredients.actions.reorderIngredient.save.label")}
            </Button>
          </>
        )}
        {isSelectMode && (
          <>
            <Button
              onClick={handleCancelBatchDelete}
              size="small"
              startIcon={<Cancel />}
              variant="outlined"
            >
              {tInventory(
                "ingredients.actions.batchDeleteIngredient.cancel.label",
              )}
            </Button>
            <Button
              color="error"
              disabled={!selectedRows.length}
              onClick={handleSubmitBatchDelete}
              size="small"
              startIcon={<Delete />}
              variant="contained"
            >
              {tInventory(
                "ingredients.actions.batchDeleteIngredient.submit.label",
                { count: selectedRows.length },
              )}
            </Button>
          </>
        )}
      </ToolbarStack>
      <DragDropProvider onDragEnd={handleDragEnd}>
        <DataGrid
          {...DATA_GRID_PROPS}
          {...rowSelectionProps}
          apiRef={apiRef}
          columns={columns}
          disableColumnFilter={isReorderMode}
          disableColumnSorting={isReorderMode}
          filterMode="server"
          filterModel={filterModel}
          hideFooterPagination={isReorderMode}
          loading={loading || isValidating}
          onFilterModelChange={handleFilterModelChange}
          onPaginationModelChange={handlePaginationModelChange}
          onSortModelChange={handleSortModelChange}
          pageSizeOptions={getPageSizeOptions(paginationModel.pageSize)}
          paginationMode="server"
          paginationModel={paginationModel}
          rowCount={rowCount}
          rows={rows}
          slots={{
            ...DATA_GRID_PROPS.slots,
            row: isReorderMode ? Sortable : undefined,
          }}
          sortingMode="server"
          sortModel={sortModel}
        />
      </DragDropProvider>
    </>
  );
};

export default Ingredients;
