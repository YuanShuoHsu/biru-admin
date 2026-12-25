import { renderEmptyableCell } from "@/components/EmptyCell";

import type { GridColDef } from "@mui/x-data-grid";

import type { InvoicePeriodReportStore } from "@/types/reports";

export const getInvoiceStoreColumns = (
  headerName: string,
  stores: InvoicePeriodReportStore[] = [],
): GridColDef[] =>
  stores.length > 1
    ? [
        {
          field: "organizationSlug",
          headerName,
          renderCell: renderEmptyableCell,
          type: "singleSelect",
          valueOptions: stores.map(({ name, slug }) => ({
            label: name,
            value: slug,
          })),
        },
      ]
    : [];
