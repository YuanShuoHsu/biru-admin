"use client";

import dynamic from "next/dynamic";
import { createContext, use, useMemo, useState } from "react";

import CardCell, { CARD_FIELD, CardFieldsContext } from "./CardCell";

import DataGridSkeleton, {
  type DataGridSkeletonProps,
} from "@/components/DataGridSkeleton";

import { useMediaQuery } from "@mui/material";
import type { Theme } from "@mui/material/styles";
import type { GridColDef } from "@mui/x-data-grid";

const SkeletonPropsContext = createContext<DataGridSkeletonProps>({});

const DataGridLoading = () => (
  <DataGridSkeleton {...use(SkeletonPropsContext)} />
);

const LazyDataGrid = dynamic(
  () => import("@mui/x-data-grid").then(({ DataGrid }) => DataGrid),
  { loading: DataGridLoading, ssr: false },
);

const DEFAULT_CARD_FIELDS = ["name"];

// 欄位少的表格手機放得下
const MAX_TABLE_COLUMNS = 4;

const CHECKBOX_COLUMN_WIDTH = 50;

const getAutoHeight = () => "auto" as const;

interface DataGridProps extends React.ComponentProps<typeof LazyDataGrid> {
  // 手機卡片先顯示的欄位，第一個是標題；其他欄位接在後面
  cardFields?: string[];
}

const getVisibleFields = ({
  columns,
  columnVisibilityModel,
  initialState,
}: Pick<
  DataGridProps,
  "columns" | "columnVisibilityModel" | "initialState"
>) => {
  const visibilityModel =
    columnVisibilityModel ?? initialState?.columns?.columnVisibilityModel;

  return columns
    .map(({ field }) => field)
    .filter((field) => visibilityModel?.[field] !== false);
};

const CardDataGrid = ({
  cardFields = DEFAULT_CARD_FIELDS,
  columns,
  columnVisibilityModel,
  ...props
}: DataGridProps) => {
  const [width, setWidth] = useState(0);

  const visibleFields = getVisibleFields({
    columns,
    columnVisibilityModel,
    initialState: props.initialState,
  });

  // autosizeColumns 會把 flex 欄位改成內容的寬度，所以固定成整列寬
  const cardWidth =
    width - (props.checkboxSelection ? CHECKBOX_COLUMN_WIDTH : 0);

  const cardColumns = useMemo<GridColDef[]>(
    () => [
      ...columns,
      {
        disableExport: true,
        field: CARD_FIELD,
        filterable: false,
        ...(cardWidth > 0
          ? { maxWidth: cardWidth, minWidth: cardWidth, width: cardWidth }
          : { flex: 1 }),
        renderCell: (params) => <CardCell {...params} />,
      },
    ],
    [cardWidth, columns],
  );

  return (
    <CardFieldsContext
      value={{
        exportFields: columns
          .filter(
            ({ disableExport, field }) =>
              !disableExport && visibleFields.includes(field),
          )
          .map(({ field }) => field),
        fields: [
          ...cardFields.filter((field) => visibleFields.includes(field)),
          ...visibleFields.filter((field) => !cardFields.includes(field)),
        ],
      }}
    >
      <LazyDataGrid
        {...props}
        columnHeaderHeight={0}
        columns={cardColumns}
        columnVisibilityModel={{
          ...Object.fromEntries(columns.map(({ field }) => [field, false])),
          [CARD_FIELD]: true,
        }}
        getRowHeight={getAutoHeight}
        onResize={(_params, _event, { api }) =>
          setWidth(api.getRootDimensions().viewportInnerSize.width)
        }
      />
    </CardFieldsContext>
  );
};

const DataGrid = ({ cardFields, ...props }: DataGridProps) => {
  const isPhone = useMediaQuery(
    (theme: Theme) => theme.breakpoints.down("sm"),
    { noSsr: true },
  );

  return (
    <SkeletonPropsContext value={props}>
      {isPhone && getVisibleFields(props).length > MAX_TABLE_COLUMNS ? (
        <CardDataGrid {...props} cardFields={cardFields} />
      ) : (
        <LazyDataGrid {...props} />
      )}
    </SkeletonPropsContext>
  );
};

export default DataGrid;
