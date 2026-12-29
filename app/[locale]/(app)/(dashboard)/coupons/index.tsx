"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useCallback, useMemo, useState } from "react";
import useSWR from "swr";

import CouponDialog from "./CouponDialog";
import GrantCouponDialog from "./GrantCouponDialog";

import AuditLogButton from "@/components/AuditLogButton";
import DataGrid from "@/components/DataGrid";
import EmptyCell, { renderEmptyableCell } from "@/components/EmptyCell";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";
import {
  DEFAULT_PAGE_SIZE,
  DEFAULT_PAGINATION_QUERY,
  getPageSizeOptions,
} from "@/constants/pagination";

import { useDataGridQueryState } from "@/hooks/useDataGridQueryState";
import {
  useBooleanFilterOperators,
  useDateFilterOperators,
  useEnumFilterOperators,
  useNumberFilterOperators,
  useStringFilterOperators,
} from "@/hooks/useFilterOperators";
import { useFormatMoney } from "@/hooks/useFormatMoney";
import { useRowSelection } from "@/hooks/useRowSelection";
import { useSession } from "@/hooks/useSession";

import {
  Add,
  Cancel,
  CardGiftcard,
  Delete,
  Edit,
  ManageSearch,
} from "@mui/icons-material";
import {
  Button,
  Chip,
  DialogContentText,
  IconButton,
  List,
  ListItem,
  ListItemText,
  Stack,
  Tooltip,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";
import { useGridApiRef } from "@mui/x-data-grid";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  Coupon,
  CouponFilterField,
  CouponListItem,
  CouponListResponse,
  CouponSortField,
} from "@/types/coupons";
import type { FilterOperator, SortDirection } from "@/types/dataGrid";
import type { Organization, OrganizationResponse } from "@/types/organizations";

import { getCouponsPath, isManagedElsewhere } from "@/utils/coupons";
import { getDataGridSearchParams } from "@/utils/dataGrid";
import { getCouponEnumOptions } from "@/utils/enumOptions";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";
import { getHref } from "@/utils/href";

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

const ChipsStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(0.5),
  height: "100%",
}));

const ToolbarStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  flexWrap: "wrap",
  gap: theme.spacing(2),
}));

interface CouponsProps {
  canGrantCoupon?: boolean;
  canViewAuditLog?: boolean;
  filterField?: CouponFilterField;
  filterOperator?: FilterOperator;
  filterValue?: string;
  loading?: boolean;
  organization?: Organization;
  organizations?: OrganizationResponse[];
  page?: number;
  pageSize?: number;
  quickFilterValue?: string;
  rowCount?: number;
  rows?: CouponListItem[];
  sortBy?: CouponSortField;
  sortDirection?: SortDirection;
}

const isExclusiveTo = (
  { applicableOrganizationIds }: Coupon,
  organizationId?: string,
) =>
  !!organizationId &&
  applicableOrganizationIds?.length === 1 &&
  applicableOrganizationIds[0] === organizationId;

const Coupons = ({
  canGrantCoupon = false,
  canViewAuditLog = false,
  filterField,
  filterOperator,
  filterValue,
  loading = false,
  organization,
  organizations: initialOrganizations = [],
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
  quickFilterValue,
  rowCount: initialRowCount = 0,
  rows: initialRows = [],
  sortBy,
  sortDirection,
}: CouponsProps) => {
  const [isSelectMode, setIsSelectMode] = useState(false);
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

  const canManageCoupon = useSession()?.user.role === "admin";

  const format = useFormatter();

  const formatMoney = useFormatMoney();

  const apiRef = useGridApiRef();

  const locale = useLocale();

  const tAuth = useTranslations("auth");
  const tCommon = useTranslations("common");
  const tCoupons = useTranslations("coupons");

  const stringFilterOperators = useStringFilterOperators();
  const enumFilterOperators = useEnumFilterOperators();
  const numberFilterOperators = useNumberFilterOperators();
  const booleanFilterOperators = useBooleanFilterOperators();
  const dateFilterOperators = useDateFilterOperators();

  const { data: organizations = initialOrganizations } = useSWR<
    OrganizationResponse[]
  >(
    !loading && canManageCoupon
      ? "/api/organizations?includeClosed=true"
      : null,
    fetcher,
    {
      fallbackData: initialOrganizations,
    },
  );

  const enumOptions = useMemo(
    () => getCouponEnumOptions(tCoupons, tCommon, organizations),
    [organizations, tCommon, tCoupons],
  );

  const couponsPath =
    canManageCoupon || organization ? getCouponsPath(organization?.slug) : null;

  const {
    data: { data: rows, total: rowCount } = {
      data: initialRows,
      total: initialRowCount,
    },
    isValidating,
    mutate,
  } = useSWR(
    !loading && couponsPath
      ? [
          couponsPath,
          filterModel.items[0]?.field,
          filterModel.items[0]?.operator,
          filterModel.items[0]?.value,
          filterModel.quickFilterValues,
          paginationModel.page,
          paginationModel.pageSize,
          sortModel,
        ]
      : null,
    async () => {
      const params = getDataGridSearchParams(
        paginationModel,
        filterModel,
        sortModel,
        enumOptions,
      );
      params.set("lang", locale);

      return fetcher<CouponListResponse>(`${couponsPath}?${params}`);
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

  const isCouponSelectable = useCallback(
    ({ claimed }: CouponListItem) => !claimed,
    [],
  );

  const {
    clearRowSelection,
    hasSelectableRows,
    rowSelectionProps,
    selectedRows,
  } = useRowSelection({
    enabled: isSelectMode,
    isRowSelectable: isCouponSelectable,
    rows,
  });

  const handleCreateCoupon = useCallback(() => {
    setDialog({
      content: (
        <CouponDialog
          coupon={null}
          mutate={mutate}
          organizations={organizations}
        />
      ),
      formId: "coupon-form",
      open: true,
      title: tCoupons("actions.createCoupon.title"),
    });
  }, [mutate, organizations, setDialog, tCoupons]);

  const handleUpdateCoupon = useCallback(
    (coupon: Coupon) => {
      setDialog({
        content: (
          <CouponDialog
            coupon={coupon}
            mutate={mutate}
            organizations={organizations}
          />
        ),
        formId: "coupon-form",
        open: true,
        title: tCoupons("actions.updateCoupon.title"),
      });
    },
    [mutate, organizations, setDialog, tCoupons],
  );

  const handleGrantCoupon = useCallback(
    (coupon: Coupon) => {
      setDialog({
        content: (
          <GrantCouponDialog
            coupon={coupon}
            mutate={mutate}
            organizationSlug={organization?.slug}
          />
        ),
        formId: "grant-coupon-form",
        open: true,
        title: tCoupons("actions.grantCoupon.title"),
      });
    },
    [mutate, organization?.slug, setDialog, tCoupons],
  );

  const handleDeleteCoupon = useCallback(
    ({ code, id }: Coupon) => {
      setDialog({
        content: (
          <DialogContentText>
            {tCoupons.rich("actions.deleteCoupon.confirm", {
              bold: (chunks) => <strong>{chunks}</strong>,
              code,
            })}
          </DialogContentText>
        ),
        onConfirm: async () => {
          try {
            await fetcher(`/api/coupons/${id}`, { method: "DELETE" });

            enqueueSnackbar(
              tCoupons("actions.deleteCoupon.success", { code }),
              { variant: "success" },
            );
          } catch (error) {
            enqueueSnackbar(getErrorMessage(error), { variant: "error" });
          }

          mutate();
        },
        open: true,
        title: tCoupons("actions.deleteCoupon.title"),
      });
    },
    [mutate, setDialog, tCoupons],
  );

  const handleEnterCouponBatchDeleteMode = useCallback(() => {
    setIsSelectMode(true);
    setTimeout(() => apiRef.current?.autosizeColumns(autosizeOptions), 0);
  }, [apiRef]);

  const handleSubmitCouponBatchDelete = useCallback(() => {
    const count = selectedRows.length;

    setDialog({
      content: (
        <ConfirmStack>
          <DialogContentText>
            {tCoupons.rich("actions.batchDeleteCoupon.submit.confirm", {
              bold: (chunks) => <strong>{chunks}</strong>,
              count,
            })}
          </DialogContentText>
          <List dense disablePadding>
            {selectedRows.map(({ code, id }) => (
              <ListItem disableGutters key={id}>
                <ListItemText primary={code} />
              </ListItem>
            ))}
          </List>
        </ConfirmStack>
      ),
      onConfirm: async () => {
        try {
          await fetcher("/api/coupons", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ids: selectedRows.map(({ id }) => id) }),
          });

          setIsSelectMode(false);
          clearRowSelection();

          setTimeout(() => apiRef.current?.autosizeColumns(autosizeOptions), 0);

          enqueueSnackbar(
            tCoupons("actions.batchDeleteCoupon.submit.success", { count }),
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
      title: tCoupons("actions.batchDeleteCoupon.submit.label", { count }),
    });
  }, [apiRef, clearRowSelection, mutate, selectedRows, setDialog, tCoupons]);

  const handleCancelCouponBatchDelete = useCallback(() => {
    setIsSelectMode(false);
    clearRowSelection();

    setTimeout(() => apiRef.current?.autosizeColumns(autosizeOptions), 0);
  }, [apiRef, clearRowSelection]);

  const organizationScopeLabel = useCallback(
    (coupon: Coupon) =>
      tCoupons(
        !coupon.applicableOrganizationIds?.length
          ? "organizationScope.all"
          : isExclusiveTo(coupon, organization?.id)
            ? "organizationScope.exclusive"
            : "organizationScope.shared",
      ),
    [organization?.id, tCoupons],
  );

  const menuItemLabels = useCallback(
    ({ freeDrink, menuItemNames }: Coupon) =>
      freeDrink ? [tCoupons("freeDrink")] : (menuItemNames ?? []),
    [tCoupons],
  );

  const columns = useMemo<GridColDef[]>(
    () => [
      ...((canManageCoupon || canGrantCoupon || canViewAuditLog) &&
      !isSelectMode
        ? [
            {
              disableColumnMenu: true,
              disableExport: true,
              field: "actions",
              filterable: false,
              headerName: tCoupons("actions.label"),
              renderCell: ({ row }: GridRenderCellParams<CouponListItem>) => (
                <ActionsStack direction="row">
                  {canManageCoupon && (
                    <Tooltip title={tCoupons("actions.updateCoupon.title")}>
                      <StyledIconButton
                        onClick={() => handleUpdateCoupon(row)}
                        size="small"
                        visible={!isManagedElsewhere(row.issueTrigger)}
                      >
                        <Edit fontSize="small" />
                      </StyledIconButton>
                    </Tooltip>
                  )}
                  {canGrantCoupon && (
                    <Tooltip title={tCoupons("actions.grantCoupon.title")}>
                      <StyledIconButton
                        onClick={() => handleGrantCoupon(row)}
                        size="small"
                        visible={row.grantable}
                      >
                        <CardGiftcard fontSize="small" />
                      </StyledIconButton>
                    </Tooltip>
                  )}
                  {canManageCoupon && (
                    <Tooltip title={tCoupons("recipients.label")}>
                      <IconButton
                        href={getHref(
                          `/coupons/${row.id}`,
                          DEFAULT_PAGINATION_QUERY,
                        )}
                        size="small"
                      >
                        <ManageSearch fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  )}
                  {canViewAuditLog && <AuditLogButton resourceId={row.id} />}
                  {canManageCoupon && hasSelectableRows && (
                    <Tooltip title={tCoupons("actions.deleteCoupon.title")}>
                      <StyledIconButton
                        color="error"
                        onClick={() => handleDeleteCoupon(row)}
                        size="small"
                        visible={isCouponSelectable(row)}
                      >
                        <Delete fontSize="small" />
                      </StyledIconButton>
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
        field: "code",
        filterOperators: stringFilterOperators,
        headerName: tCoupons("code.label"),
      },
      {
        field: "scope",
        filterOperators: enumFilterOperators,
        headerName: tCoupons("scope.label"),
        type: "singleSelect",
        valueOptions: enumOptions.scope,
      },
      canManageCoupon
        ? {
            field: "applicableOrganizationIds",
            filterOperators: enumFilterOperators,
            headerName: tCoupons("organizationScope.label"),
            renderCell: ({
              row: { applicableOrganizationIds },
            }: GridRenderCellParams<Coupon>) => (
              <ChipsStack direction="row">
                {applicableOrganizationIds?.length ? (
                  enumOptions.applicableOrganizationIds
                    .filter(({ value }) =>
                      applicableOrganizationIds.includes(value),
                    )
                    .map(({ label, value }) => (
                      <Chip
                        key={value}
                        label={label}
                        size="small"
                        variant="outlined"
                      />
                    ))
                ) : (
                  <Chip
                    label={tCoupons("organizationScope.all")}
                    size="small"
                    variant="outlined"
                  />
                )}
              </ChipsStack>
            ),
            type: "singleSelect",
            valueFormatter: (value: Coupon["applicableOrganizationIds"]) =>
              value?.length
                ? enumOptions.applicableOrganizationIds
                    .filter((option) => value.includes(option.value))
                    .map(({ label }) => label)
                    .join(tCommon("delimiter"))
                : tCoupons("organizationScope.all"),
            valueOptions: enumOptions.applicableOrganizationIds,
          }
        : {
            field: "applicableOrganizationIds",
            filterable: false,
            headerName: tCoupons("organizationScope.label"),
            renderCell: ({ row }: GridRenderCellParams<Coupon>) => (
              <ChipsStack direction="row">
                <Chip
                  label={organizationScopeLabel(row)}
                  size="small"
                  variant="outlined"
                />
              </ChipsStack>
            ),
            sortable: false,
            valueGetter: (_value, row: Coupon) => organizationScopeLabel(row),
          },
      {
        field: "menuSectionIds",
        filterable: false,
        headerName: tCoupons("menuSectionIds.label"),
        renderCell: ({
          row: { menuSectionNames },
        }: GridRenderCellParams<Coupon>) =>
          menuSectionNames?.length ? (
            <ChipsStack direction="row">
              {menuSectionNames.map((name) => (
                <Chip key={name} label={name} size="small" variant="outlined" />
              ))}
            </ChipsStack>
          ) : (
            <EmptyCell />
          ),
        valueGetter: (_value, row: Coupon) =>
          row.menuSectionNames?.join(tCommon("delimiter")) ?? "",
      },
      {
        field: "menuItemIds",
        filterable: false,
        headerName: tCoupons("menuItemIds.label"),
        renderCell: ({ row }: GridRenderCellParams<Coupon>) => {
          const names = menuItemLabels(row);

          return names.length > 0 ? (
            <ChipsStack direction="row">
              {names.map((name) => (
                <Chip key={name} label={name} size="small" variant="outlined" />
              ))}
            </ChipsStack>
          ) : (
            <EmptyCell />
          );
        },
        valueGetter: (_value, row: Coupon) =>
          menuItemLabels(row).join(tCommon("delimiter")),
      },
      {
        field: "discountType",
        filterOperators: enumFilterOperators,
        headerName: tCoupons("discountType.label"),
        type: "singleSelect",
        valueOptions: enumOptions.discountType,
      },
      {
        field: "discountValue",
        filterOperators: numberFilterOperators,
        headerName: tCoupons("discount"),
        valueGetter: (_value: unknown, coupon: Coupon) =>
          coupon.discountType === "percentage"
            ? `${format.number(Number(coupon.discountValue))}%`
            : formatMoney(
                Number(coupon.discountValue),
                coupon.discountCurrency,
              ),
      },
      {
        field: "minSubtotal",
        filterOperators: numberFilterOperators,
        headerName: `${tCoupons("minSubtotal.label")} ${tCommon("optional")}`,
        renderCell: renderEmptyableCell,
        valueGetter: (
          _value: unknown,
          { discountCurrency, minSubtotal }: Coupon,
        ) =>
          minSubtotal == null
            ? ""
            : formatMoney(Number(minSubtotal), discountCurrency),
      },
      {
        field: "usedCount",
        filterOperators: numberFilterOperators,
        headerName: tCoupons("usage"),
        valueFormatter: (value: number) => format.number(value),
      },
      {
        field: "reservedCount",
        filterable: false,
        headerName: tCoupons("reservedCount"),
        sortable: false,
        valueFormatter: (value: number) => format.number(value),
      },
      {
        field: "totalLimit",
        filterOperators: numberFilterOperators,
        headerName: `${tCoupons("totalLimit.label")} ${tCommon("optional")}`,
        valueGetter: (_value: unknown, { totalLimit }: Coupon) =>
          totalLimit == null
            ? tCoupons("unlimited")
            : format.number(totalLimit),
      },
      {
        field: "perUserLimit",
        filterOperators: numberFilterOperators,
        headerName: `${tCoupons("perUserLimit.label")} ${tCommon("optional")}`,
        valueGetter: (_value: unknown, { perUserLimit }: Coupon) =>
          perUserLimit == null
            ? tCoupons("unlimited")
            : format.number(perUserLimit),
      },
      {
        field: "pointsCost",
        filterOperators: numberFilterOperators,
        headerName: `${tCoupons("pointsCost.label")} ${tCommon("optional")}`,
        renderCell: renderEmptyableCell,
        valueGetter: (_value: unknown, { pointsCost }: Coupon) =>
          pointsCost == null
            ? ""
            : tAuth("points.points", {
                count: pointsCost,
                points: format.number(pointsCost),
              }),
      },
      {
        field: "validFrom",
        filterOperators: dateFilterOperators,
        headerName: `${tCoupons("validFrom.label")} ${tCommon("optional")}`,
        renderCell: renderEmptyableCell,
        valueFormatter: (value: string | null) =>
          value ? format.dateTime(new Date(value), "short") : "",
      },
      {
        field: "validThrough",
        filterOperators: dateFilterOperators,
        headerName: `${tCoupons("validUntil.label")} ${tCommon("optional")}`,
        valueFormatter: (value: string | null) =>
          value
            ? format.dateTime(new Date(value), "short")
            : tCoupons("unlimited"),
      },
      {
        field: "distribution",
        filterOperators: enumFilterOperators,
        headerName: tCoupons("distribution"),
        renderCell: ({ row }: GridRenderCellParams<Coupon>) => (
          <ChipsStack direction="row">
            {row.isPublic && (
              <Chip
                label={tCoupons("isPublic.label")}
                size="small"
                variant="outlined"
              />
            )}
            {row.isClaimable && (
              <Chip
                label={tCoupons("isClaimable.label")}
                size="small"
                variant="outlined"
              />
            )}
            {row.issueTrigger && (
              <Chip
                color="info"
                label={tCoupons(`issueTrigger.${row.issueTrigger}`)}
                size="small"
                variant="outlined"
              />
            )}
          </ChipsStack>
        ),
        type: "singleSelect",
        valueFormatter: (
          _value,
          { isClaimable, isPublic, issueTrigger }: Coupon,
        ) =>
          [
            ...(isPublic ? [tCoupons("isPublic.label")] : []),
            ...(isClaimable ? [tCoupons("isClaimable.label")] : []),
            ...(issueTrigger ? [tCoupons(`issueTrigger.${issueTrigger}`)] : []),
          ].join(tCommon("delimiter")),
        valueOptions: enumOptions.distribution,
      },
      {
        field: "isActive",
        filterOperators: booleanFilterOperators,
        headerName: tCoupons("isActive.label"),
        renderCell: ({ row: { isActive } }: GridRenderCellParams<Coupon>) => (
          <Chip
            color={isActive ? "success" : "default"}
            label={tCoupons(isActive ? "isActive.active" : "isActive.inactive")}
            size="small"
            variant="outlined"
          />
        ),
        type: "boolean",
      },
      {
        field: "createdAt",
        filterOperators: dateFilterOperators,
        headerName: tCoupons("createdAt"),
        valueFormatter: (value: string) =>
          format.dateTime(new Date(value), "short"),
      },
    ],
    [
      booleanFilterOperators,
      canGrantCoupon,
      canManageCoupon,
      canViewAuditLog,
      dateFilterOperators,
      enumFilterOperators,
      enumOptions,
      format,
      formatMoney,
      handleDeleteCoupon,
      handleGrantCoupon,
      handleUpdateCoupon,
      hasSelectableRows,
      isCouponSelectable,
      isSelectMode,
      menuItemLabels,
      numberFilterOperators,
      organizationScopeLabel,
      stringFilterOperators,
      tAuth,
      tCommon,
      tCoupons,
    ],
  );

  return (
    <>
      {canManageCoupon && (
        <ToolbarStack direction="row">
          {!isSelectMode && (
            <>
              <Button
                disabled={loading}
                onClick={handleCreateCoupon}
                size="small"
                startIcon={<Add />}
                variant="contained"
              >
                {tCoupons("actions.createCoupon.title")}
              </Button>
              <Button
                disabled={!hasSelectableRows}
                onClick={handleEnterCouponBatchDeleteMode}
                size="small"
                startIcon={<Delete />}
                variant="outlined"
              >
                {tCoupons("actions.batchDeleteCoupon.title")}
              </Button>
            </>
          )}
          {isSelectMode && (
            <>
              <Button
                onClick={handleCancelCouponBatchDelete}
                size="small"
                startIcon={<Cancel />}
                variant="outlined"
              >
                {tCoupons("actions.batchDeleteCoupon.cancel.label")}
              </Button>
              <Button
                color="error"
                disabled={!selectedRows.length}
                onClick={handleSubmitCouponBatchDelete}
                size="small"
                startIcon={<Delete />}
                variant="contained"
              >
                {tCoupons("actions.batchDeleteCoupon.submit.label", {
                  count: selectedRows.length,
                })}
              </Button>
            </>
          )}
        </ToolbarStack>
      )}
      <DataGrid
        {...DATA_GRID_PROPS}
        {...rowSelectionProps}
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
    </>
  );
};

export default Coupons;
