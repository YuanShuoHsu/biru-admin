"use client";

// https://mui.com/x/react-data-grid/components/#CustomPaginationGrid.tsx

import {
  Pagination,
  TablePaginationActions,
  type TablePaginationActionsProps,
  useMediaQuery,
} from "@mui/material";
import type { Theme } from "@mui/material/styles";
import {
  gridPageCountSelector,
  useGridApiContext,
  useGridSelector,
} from "@mui/x-data-grid";

const CustomPagination = (props: TablePaginationActionsProps) => {
  const { className, onPageChange, page } = props;

  const apiRef = useGridApiContext();
  const pageCount = useGridSelector(apiRef, gridPageCountSelector);

  const isMobile = useMediaQuery<Theme>(({ breakpoints }) =>
    breakpoints.down("sm"),
  );

  if (isMobile) return <TablePaginationActions {...props} />;

  return (
    <Pagination
      className={className}
      color="primary"
      count={pageCount}
      onChange={(event, newPage) => {
        onPageChange(event as React.MouseEvent<HTMLButtonElement>, newPage - 1);
      }}
      page={page + 1}
    />
  );
};

export default CustomPagination;
