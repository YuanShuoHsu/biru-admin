"use client";

import dynamic from "next/dynamic";
import { createContext, use, useMemo } from "react";

import DataGridSkeleton, {
  type DataGridSkeletonProps,
} from "@/components/DataGridSkeleton";

import RowActionsMenu from "./RowActionsMenu";

import { useMediaQuery } from "@mui/material";
import type { Theme } from "@mui/material/styles";
import type {
  GridColDef,
  GridColumnVisibilityModel,
  GridRenderCellParams,
} from "@mui/x-data-grid";

const SkeletonPropsContext = createContext<DataGridSkeletonProps>({});

const ColumnsContext = createContext<readonly GridColDef[]>([]);

const DataGridLoading = () => (
  <DataGridSkeleton {...use(SkeletonPropsContext)} />
);

const LazyDataGrid = dynamic(
  () => import("@mui/x-data-grid").then(({ DataGrid }) => DataGrid),
  { loading: DataGridLoading, ssr: false },
);

// GridCell 在自己的 render 裡呼叫 renderCell，所以能讀 context；包成元件的話，回傳 undefined 時就不會改顯示欄位的值
const useLatestCell = (params: GridRenderCellParams) =>
  use(ColumnsContext)
    .find(({ field }) => field === params.field)
    ?.renderCell?.(params);

const useRowActionsMenuCell = (params: GridRenderCellParams) => (
  <RowActionsMenu>{useLatestCell(params)}</RowActionsMenu>
);

const ACTIONS_FIELD = "actions";

const TITLE_MAX_WIDTH = 260;

// 手機一次只看得到兩三欄，這些欄位認不出是哪一筆，所以不放在最前面
const NON_TITLE_FIELDS = new Set([
  ACTIONS_FIELD,
  "avatar",
  "closedAt",
  "imageUrl",
  "joinedAsPlatformAdmin",
  "logo",
  "reorder",
  "status",
]);

const toMobileColumns = (
  columns: readonly GridColDef[],
  columnVisibilityModel: GridColumnVisibilityModel | undefined,
) => {
  const actions = columns.find(({ field }) => field === ACTIONS_FIELD);
  const title = columns.find(
    ({ field }) =>
      !NON_TITLE_FIELDS.has(field) && columnVisibilityModel?.[field] !== false,
  );
  if (!actions || !title) return columns;

  return [
    { ...title, maxWidth: TITLE_MAX_WIDTH },
    { ...actions, renderCell: useRowActionsMenuCell },
    ...columns.filter((column) => column !== actions && column !== title),
  ];
};

const DataGrid = ({
  columns,
  ...props
}: React.ComponentProps<typeof LazyDataGrid>) => {
  const isMobile = useMediaQuery<Theme>(({ breakpoints }) =>
    breakpoints.down("sm"),
  );

  // autosizeColumns 量完寬度會把量之前的欄位定義寫回去，這段期間更新的 renderCell 會被蓋掉
  const gridColumns = useMemo(() => {
    const latestColumns = columns.map((column) =>
      column.renderCell ? { ...column, renderCell: useLatestCell } : column,
    );

    return isMobile
      ? toMobileColumns(latestColumns, props.columnVisibilityModel)
      : latestColumns;
  }, [columns, isMobile, props.columnVisibilityModel]);

  return (
    <SkeletonPropsContext value={{ ...props, columns }}>
      <ColumnsContext value={columns}>
        <LazyDataGrid {...props} columns={gridColumns} />
      </ColumnsContext>
    </SkeletonPropsContext>
  );
};

export default DataGrid;
