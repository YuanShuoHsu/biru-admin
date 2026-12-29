"use client";

import dynamic from "next/dynamic";
import { createContext, use, useMemo } from "react";

import DataGridSkeleton, {
  type DataGridSkeletonProps,
} from "@/components/DataGridSkeleton";

import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";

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

const DataGrid = ({
  columns,
  ...props
}: React.ComponentProps<typeof LazyDataGrid>) => {
  // autosizeColumns 量完寬度會把量之前的欄位定義寫回去，這段期間更新的 renderCell 會被蓋掉
  const gridColumns = useMemo(
    () =>
      columns.map((column) =>
        column.renderCell ? { ...column, renderCell: useLatestCell } : column,
      ),
    [columns],
  );

  return (
    <SkeletonPropsContext value={{ ...props, columns }}>
      <ColumnsContext value={columns}>
        <LazyDataGrid {...props} columns={gridColumns} />
      </ColumnsContext>
    </SkeletonPropsContext>
  );
};

export default DataGrid;
