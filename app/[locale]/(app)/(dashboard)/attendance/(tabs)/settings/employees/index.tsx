"use client";

import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useCallback, useMemo, useState } from "react";
import useSWR, { mutate as mutateCache } from "swr";

import AddEmployeeDialog from "./AddEmployeeDialog";

import DataGrid from "@/components/DataGrid";
import { renderEmptyableCell } from "@/components/EmptyCell";
import MoreActionsMenu from "@/components/MoreActionsMenu";

import { EMPLOYEE_STATUS_COLORS } from "@/constants/attendance";
import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";
import { DEFAULT_PAGE_SIZE, getPageSizeOptions } from "@/constants/pagination";

import { useDataGridQueryState } from "@/hooks/useDataGridQueryState";
import { useEmployeeDialogs } from "@/hooks/useEmployeeDialogs";
import {
  useDateFilterOperators,
  useEnumFilterOperators,
  useStringFilterOperators,
} from "@/hooks/useFilterOperators";
import { attendanceReviewCountsKey } from "@/hooks/useAttendanceReviewCounts";
import { useCsvDownload } from "@/hooks/useCsvDownload";
import { useRowSelection } from "@/hooks/useRowSelection";

import { usePathname } from "@/i18n/navigation";

import { Add, Cancel, Delete, History } from "@mui/icons-material";
import {
  Button,
  Chip,
  DialogContentText,
  Link,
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
  AttendanceEmployeeFilterField,
  AttendanceEmployeeSortField,
  AttendanceEmploymentType,
  AttendanceLegalStatus,
  AttendanceLegalStatusObligation,
  AttendanceMember,
  AttendanceMemberPage,
  AttendanceWorkPermitStatus,
  FoodHygieneStatus,
} from "@/types/attendance";
import type { FilterOperator, SortDirection } from "@/types/dataGrid";
import type { Organization } from "@/types/organizations";

import { attendancePath } from "@/utils/attendance";
import {
  getDataGridFilterSortParams,
  getDataGridSearchParams,
} from "@/utils/dataGrid";
import { getAttendanceEmployeeEnumOptions } from "@/utils/enumOptions";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";
import { getHref } from "@/utils/href";

const ConfirmStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
}));

const StyledStack = styled(Stack)({
  height: "100%",
  alignItems: "center",
});

const StyledHistory = styled(History)(({ theme }) => ({
  marginLeft: theme.spacing(0.5),
}));

const ToolbarStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(1),
}));

interface EmployeesProps {
  canDelete?: boolean;
  canInvite?: boolean;
  canWrite?: boolean;
  filterField?: AttendanceEmployeeFilterField;
  filterOperator?: FilterOperator;
  filterValue?: string;
  legalStatusObligations?: AttendanceLegalStatusObligation[];
  loading?: boolean;
  organization?: Organization;
  page?: number;
  pageSize?: number;
  quickFilterValue?: string;
  rowCount?: number;
  rows?: AttendanceMember[];
  sortBy?: AttendanceEmployeeSortField;
  sortDirection?: SortDirection;
}

const Employees = ({
  canDelete = false,
  canInvite = false,
  canWrite = false,
  filterField,
  filterOperator,
  filterValue,
  legalStatusObligations = [],
  loading = false,
  organization,
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
  quickFilterValue,
  rowCount: initialRowCount = 0,
  rows: initialRows = [],
  sortBy,
  sortDirection,
}: EmployeesProps) => {
  const organizationSlug = organization?.slug ?? "";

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

  const pathname = usePathname();

  const { setDialog } = useDialogStore((state) => state);

  const dateFilterOperators = useDateFilterOperators();
  const enumFilterOperators = useEnumFilterOperators();
  const stringFilterOperators = useStringFilterOperators();

  const apiRef = useGridApiRef();

  const format = useFormatter();

  const tAttendance = useTranslations("attendance");
  const tCommon = useTranslations("common");

  const enumOptions = useMemo(
    () => getAttendanceEmployeeEnumOptions(tAttendance),
    [tAttendance],
  );

  const date = useCallback(
    (value: string) => format.dateTime(new Date(value), "date"),
    [format],
  );

  const { download, downloading } = useCsvDownload();

  const base = attendancePath(organizationSlug, "org", "members");

  const {
    data: { data: rows, total: rowCount } = {
      data: initialRows,
      total: initialRowCount,
    },
    isValidating,
    mutate,
  } = useSWR(
    !loading && [base, paginationModel, filterModel, sortModel],
    () =>
      fetcher<AttendanceMemberPage>(
        `${base}?${getDataGridSearchParams(paginationModel, filterModel, sortModel, enumOptions)}`,
      ),
    {
      fallbackData: { data: initialRows, total: initialRowCount },
      keepPreviousData: true,
      onSuccess: () => {
        setTimeout(() => {
          apiRef.current?.autosizeColumns(autosizeOptions);
        }, 0);
        mutateCache(attendanceReviewCountsKey(organizationSlug));
      },
    },
  );

  const getEmployeeRowId = useCallback(
    ({ userId }: AttendanceMember) => userId,
    [],
  );

  const isEmployeeSelectable = useCallback(
    ({ deletable, employee }: AttendanceMember) => deletable && !!employee,
    [],
  );

  const {
    clearRowSelection,
    hasSelectableRows,
    rowSelectionProps,
    selectedRows,
  } = useRowSelection({
    enabled: isSelectMode,
    getRowId: getEmployeeRowId,
    isRowSelectable: isEmployeeSelectable,
    rows,
  });

  const hasUnconfigured = useMemo(
    () => rows.some(({ employee }) => !employee),
    [rows],
  );

  const { handleEmployeeDialog } = useEmployeeDialogs({
    legalStatusObligations,
    mutate,
    organizationSlug,
  });

  const handleAddEmployee = useCallback(
    () =>
      setDialog({
        content: (
          <AddEmployeeDialog
            canInvite={canInvite}
            onSelect={handleEmployeeDialog}
            organizationSlug={organizationSlug}
          />
        ),
        open: true,
        showConfirm: false,
        title: tAttendance("employees.actions.create"),
      }),
    [canInvite, handleEmployeeDialog, organizationSlug, setDialog, tAttendance],
  );

  const handleEnterEmployeeBatchDeleteMode = useCallback(() => {
    setIsSelectMode(true);
    setTimeout(() => apiRef.current?.autosizeColumns(autosizeOptions), 0);
  }, [apiRef]);

  const handleSubmitEmployeeBatchDelete = useCallback(() => {
    const count = selectedRows.length;

    setDialog({
      content: (
        <ConfirmStack>
          <DialogContentText>
            {tAttendance.rich("employees.actions.batchDelete.submit.confirm", {
              bold: (chunks) => <strong>{chunks}</strong>,
              count,
            })}
          </DialogContentText>
          <List dense disablePadding>
            {selectedRows.map(({ name, userId }) => (
              <ListItem disableGutters key={userId}>
                <ListItemText primary={name} />
              </ListItem>
            ))}
          </List>
        </ConfirmStack>
      ),
      onConfirm: async () => {
        try {
          await fetcher(attendancePath(organizationSlug, "org", "employees"), {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ids: selectedRows.flatMap(({ employee }) => employee?.id ?? []),
            }),
          });

          setIsSelectMode(false);
          clearRowSelection();

          setTimeout(() => apiRef.current?.autosizeColumns(autosizeOptions), 0);

          enqueueSnackbar(
            tAttendance("employees.actions.batchDelete.submit.success", {
              count,
            }),
            {
              variant: "success",
            },
          );
        } catch (error) {
          enqueueSnackbar(getErrorMessage(error), {
            variant: "error",
          });
        }

        mutate();
      },
      open: true,
      title: tAttendance("employees.actions.batchDelete.submit.label", {
        count,
      }),
    });
  }, [
    apiRef,
    clearRowSelection,
    mutate,
    organizationSlug,
    selectedRows,
    setDialog,
    tAttendance,
  ]);

  const handleCancelEmployeeBatchDelete = useCallback(() => {
    setIsSelectMode(false);
    clearRowSelection();

    setTimeout(() => apiRef.current?.autosizeColumns(autosizeOptions), 0);
  }, [apiRef, clearRowSelection]);

  const columns = useMemo<GridColDef[]>(
    () => [
      ...(canWrite && hasUnconfigured && !isSelectMode
        ? [
            {
              disableColumnMenu: true,
              disableExport: true,
              field: "actions",
              filterable: false,
              headerName: tAttendance("actions"),
              renderCell: ({ row }: GridRenderCellParams<AttendanceMember>) =>
                !row.employee && (
                  <Button
                    onClick={() => handleEmployeeDialog(row)}
                    size="small"
                  >
                    {tAttendance("employees.actions.setUp")}
                  </Button>
                ),
              resizable: false,
              sortable: false,
            },
          ]
        : []),
      {
        field: "name",
        filterOperators: stringFilterOperators,
        headerName: tAttendance("employee"),
        renderCell: ({ row }: GridRenderCellParams<AttendanceMember>) =>
          row.employee ? (
            <Link
              href={getHref(`${pathname}/${row.employee.id}`, {
                organization: organizationSlug,
              })}
            >
              {row.name}
            </Link>
          ) : (
            row.name
          ),
      },
      {
        field: "email",
        filterOperators: stringFilterOperators,
        headerName: tAttendance("account"),
      },
      {
        field: "jobTitle",
        filterOperators: stringFilterOperators,
        headerName: `${tAttendance("jobTitle")} ${tCommon("optional")}`,
        renderCell: renderEmptyableCell,
        valueGetter: (_, row: AttendanceMember) => row.employee?.jobTitle,
      },
      {
        field: "hiredAt",
        filterOperators: dateFilterOperators,
        headerName: tAttendance("hiredAt"),
        renderCell: renderEmptyableCell,
        valueGetter: (_, row: AttendanceMember) => row.employee?.hiredAt,
        valueFormatter: (value: string | undefined) =>
          value ? date(value) : "",
      },
      {
        field: "terminatedAt",
        filterOperators: dateFilterOperators,
        headerName: `${tAttendance("terminatedAt")} ${tCommon("optional")}`,
        renderCell: renderEmptyableCell,
        valueGetter: (_, row: AttendanceMember) => row.employee?.terminatedAt,
        valueFormatter: (value: string | null | undefined) =>
          value ? date(value) : "",
      },
      {
        field: "employmentType",
        filterOperators: enumFilterOperators,
        headerName: tAttendance("employmentType.label"),
        renderCell: (params: GridRenderCellParams<AttendanceMember>) =>
          params.value ? (
            <Chip
              color={params.value === "fullTime" ? "primary" : "secondary"}
              label={params.formattedValue}
              size="small"
              variant="outlined"
            />
          ) : (
            renderEmptyableCell(params)
          ),
        type: "singleSelect",
        valueFormatter: (value: AttendanceEmploymentType | undefined) =>
          value ? tAttendance(`employmentType.options.${value}`) : "",
        valueGetter: (_, row: AttendanceMember) => row.employee?.employmentType,
        valueOptions: enumOptions.employmentType,
      },
      {
        field: "legalStatus",
        filterOperators: enumFilterOperators,
        headerName: tAttendance("legalStatus.label"),
        renderCell: renderEmptyableCell,
        type: "singleSelect",
        valueFormatter: (value: AttendanceLegalStatus | undefined) =>
          value ? tAttendance(`legalStatus.options.${value}`) : "",
        valueGetter: (_, row: AttendanceMember) => row.employee?.legalStatus,
        valueOptions: enumOptions.legalStatus,
      },
      {
        field: "workPermitStatus",
        filterOperators: enumFilterOperators,
        headerName: tAttendance("workPermits.daysLeft"),
        renderCell: (
          params: GridRenderCellParams<
            AttendanceMember,
            AttendanceWorkPermitStatus | null
          >,
        ) =>
          params.value === null ? (
            renderEmptyableCell(params)
          ) : params.value === "valid" ? (
            params.formattedValue
          ) : (
            <Chip
              color={params.value === "invalid" ? "error" : "warning"}
              label={params.formattedValue}
              size="small"
              variant="outlined"
            />
          ),
        type: "singleSelect",
        valueFormatter: (
          value: AttendanceWorkPermitStatus | null,
          { workPermitDaysLeft }: AttendanceMember,
        ) =>
          value === null
            ? ""
            : workPermitDaysLeft === null
              ? tAttendance("workPermits.invalid")
              : tAttendance("duration.days", { days: workPermitDaysLeft }),
        valueOptions: enumOptions.workPermitStatus,
      },
      {
        field: "healthCheckStatus",
        filterOperators: enumFilterOperators,
        headerName: tAttendance("healthChecks.status.label"),
        renderCell: (
          params: GridRenderCellParams<
            AttendanceMember,
            FoodHygieneStatus | null
          >,
        ) =>
          params.value === null ? (
            renderEmptyableCell(params)
          ) : params.value === "valid" ? (
            params.formattedValue
          ) : (
            <Chip
              color={params.value === "invalid" ? "error" : "warning"}
              label={params.formattedValue}
              size="small"
              variant="outlined"
            />
          ),
        type: "singleSelect",
        valueFormatter: (
          value: FoodHygieneStatus | null,
          { healthCheckExpiresOn }: AttendanceMember,
        ) =>
          value === null
            ? ""
            : value === "invalid" || !healthCheckExpiresOn
              ? tAttendance("healthChecks.status.options.invalid")
              : tAttendance("healthChecks.status.until", {
                  date: date(healthCheckExpiresOn),
                }),
        valueOptions: enumOptions.healthCheckStatus,
      },
      {
        field: "hygieneTrainingStatus",
        filterOperators: enumFilterOperators,
        headerName: tAttendance("hygieneTrainings.status.label"),
        renderCell: (
          params: GridRenderCellParams<
            AttendanceMember,
            FoodHygieneStatus | null
          >,
        ) => {
          if (params.value === null) return renderEmptyableCell(params);

          const { length: count } = params.row.hygieneTrainingMissedYears;

          return (
            <StyledStack direction="row">
              {params.value === "valid" ? (
                params.formattedValue
              ) : (
                <Chip
                  color={params.value === "invalid" ? "error" : "warning"}
                  label={params.formattedValue}
                  size="small"
                  variant="outlined"
                />
              )}
              {count > 0 && (
                <Tooltip
                  title={tAttendance("hygieneTrainings.status.missedYears", {
                    count,
                  })}
                >
                  <StyledHistory color="warning" fontSize="small" />
                </Tooltip>
              )}
            </StyledStack>
          );
        },
        type: "singleSelect",
        valueOptions: enumOptions.hygieneTrainingStatus,
      },
      {
        field: "status",
        filterOperators: enumFilterOperators,
        headerName: tAttendance("employeeStatus.label"),
        renderCell: ({
          row: { status },
        }: GridRenderCellParams<AttendanceMember>) => (
          <Chip
            color={EMPLOYEE_STATUS_COLORS[status]}
            label={tAttendance(`employeeStatus.options.${status}`)}
            size="small"
            variant="outlined"
          />
        ),
        type: "singleSelect",
        valueOptions: enumOptions.status,
      },
    ],
    [
      canWrite,
      date,
      dateFilterOperators,
      enumFilterOperators,
      enumOptions.employmentType,
      enumOptions.healthCheckStatus,
      enumOptions.hygieneTrainingStatus,
      enumOptions.legalStatus,
      enumOptions.status,
      enumOptions.workPermitStatus,
      handleEmployeeDialog,
      hasUnconfigured,
      isSelectMode,
      organizationSlug,
      pathname,
      stringFilterOperators,
      tAttendance,
      tCommon,
    ],
  );

  return (
    <>
      {(canWrite || canDelete) && (
        <ToolbarStack direction="row">
          {canWrite && !isSelectMode && (
            <Button
              onClick={handleAddEmployee}
              size="small"
              startIcon={<Add />}
              variant="contained"
            >
              {tAttendance("employees.actions.create")}
            </Button>
          )}
          {canDelete && !isSelectMode && (
            <MoreActionsMenu
              actions={[
                {
                  disabledReason: hasSelectableRows
                    ? undefined
                    : tAttendance("employees.actions.batchDelete.unavailable"),
                  label: tAttendance("employees.actions.batchDelete.title"),
                  onClick: handleEnterEmployeeBatchDeleteMode,
                },
              ]}
            />
          )}
          {isSelectMode && (
            <>
              <Button
                onClick={handleCancelEmployeeBatchDelete}
                size="small"
                startIcon={<Cancel />}
                variant="outlined"
              >
                {tAttendance("employees.actions.batchDelete.cancel.label")}
              </Button>
              <Button
                color="error"
                disabled={!selectedRows.length}
                onClick={handleSubmitEmployeeBatchDelete}
                size="small"
                startIcon={<Delete />}
                variant="contained"
              >
                {tAttendance("employees.actions.batchDelete.submit.label", {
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
        getRowId={({ userId }) => userId}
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
        slotProps={{
          ...DATA_GRID_PROPS.slotProps,
          toolbar: {
            exportingCsv: downloading,
            onExportCsv: organization
              ? (fileName) =>
                  download(
                    `${base}/export.csv?${getDataGridFilterSortParams(filterModel, sortModel, enumOptions)}`,
                    fileName,
                  )
              : undefined,
          },
        }}
      />
    </>
  );
};

export default Employees;
