import { useCallback, useState } from "react";

import { Sortable } from "@/components/Sortable";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from "@/constants/pagination";

import { arrayMove } from "@dnd-kit/helpers";
import type { DragEndEvent } from "@dnd-kit/react";
import { isSortableOperation } from "@dnd-kit/react/sortable";

import type {
  GridFilterModel,
  GridPaginationModel,
  GridSortModel,
} from "@mui/x-data-grid";
import { useGridApiRef } from "@mui/x-data-grid";

import { isFilteredOrSorted } from "@/utils/dataGrid";

export const useReorderDataGrid = <Row extends { id: string }>() => {
  const [draftRows, setDraftRows] = useState<Row[] | null>(null);
  const isReorderMode = draftRows !== null;
  const [filterModel, setFilterModel] = useState<GridFilterModel>({
    items: [],
  });
  const [sortModel, setSortModel] = useState<GridSortModel>([]);
  const [paginationModel, setPaginationModel] = useState<GridPaginationModel>({
    page: 0,
    pageSize: DEFAULT_PAGE_SIZE,
  });

  const apiRef = useGridApiRef();

  const autosizeColumns = useCallback(() => {
    setTimeout(() => apiRef.current?.autosizeColumns(autosizeOptions), 0);
  }, [apiRef]);

  const handleDragEnd = ({ operation }: DragEndEvent) => {
    if (!isSortableOperation(operation)) return;

    const { canceled, source } = operation;
    if (canceled || !source) return;

    const fromIndex = source.initialIndex;
    const toIndex = source.index;
    if (fromIndex === toIndex) return;

    setDraftRows((rows) => rows && arrayMove(rows, fromIndex, toIndex));
  };

  return {
    autosizeColumns,
    draftRows,
    gridProps: {
      ...DATA_GRID_PROPS,
      apiRef,
      disableColumnFilter: isReorderMode,
      disableColumnSorting: isReorderMode,
      filterModel,
      hideFooterPagination: isReorderMode,
      onFilterModelChange: setFilterModel,
      onPaginationModelChange: (model: GridPaginationModel) => {
        if (!isReorderMode) setPaginationModel(model);
        apiRef.current?.autosizeColumns(autosizeOptions);
      },
      onSortModelChange: setSortModel,
      paginationModel: isReorderMode
        ? { page: 0, pageSize: MAX_PAGE_SIZE }
        : paginationModel,
      slotProps: {
        ...DATA_GRID_PROPS.slotProps,
        toolbar: { disableQuickFilter: isReorderMode },
      },
      slots: {
        ...DATA_GRID_PROPS.slots,
        row: isReorderMode ? Sortable : undefined,
      },
      sortModel,
    },
    handleDragEnd,
    isFilteredOrSorted: isFilteredOrSorted(filterModel, sortModel),
    isReorderMode,
    setDraftRows,
  };
};
