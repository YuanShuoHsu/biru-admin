import type { GridPaginationModel } from "@mui/x-data-grid";

export type ChecklistRunBooleanFilter = "" | "false" | "true";

export interface ChecklistRunFilters {
  completed: ChecklistRunBooleanFilter;
  from: string;
  outOfRange: ChecklistRunBooleanFilter;
  templateId: string;
  to: string;
}

export const toChecklistRunBooleanFilter = (
  value?: string,
): ChecklistRunBooleanFilter =>
  value === "true" || value === "false" ? value : "";

const getChecklistRunFilterParams = (filters: ChecklistRunFilters) =>
  Object.fromEntries(Object.entries(filters).filter(([, value]) => value));

export const getChecklistRunsUrl = (
  organizationSlug: string,
  { page, pageSize }: GridPaginationModel,
  filters: ChecklistRunFilters,
) =>
  `/api/organizations/${organizationSlug}/checklists/runs?${new URLSearchParams(
    {
      limit: String(pageSize),
      offset: String(page * pageSize),
      ...getChecklistRunFilterParams(filters),
    },
  )}`;

export const getChecklistRunsExportUrl = (
  organizationSlug: string,
  filters: ChecklistRunFilters,
) =>
  `/api/organizations/${organizationSlug}/checklists/runs/export.csv?${new URLSearchParams(getChecklistRunFilterParams(filters))}`;
