"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useCallback, useMemo } from "react";
import useSWR from "swr";

import UpdateMenuSectionDialog from "./UpdateMenuSectionDialog";

import AuditLogButton from "@/components/AuditLogButton";
import DataGrid from "@/components/DataGrid";
import { renderEmptyableCell } from "@/components/EmptyCell";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";

import { Edit } from "@mui/icons-material";
import { Chip, IconButton, Stack, Tooltip } from "@mui/material";
import { styled } from "@mui/material/styles";
import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";
import { useGridApiRef } from "@mui/x-data-grid";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  StoreCatalogSection,
  StoreCatalogSectionListResponse,
} from "@/types/catalog";
import type { KitchenStation } from "@/types/orders";

import { localize } from "@/utils/locale";

const ActionsStack = styled(Stack)(({ theme }) => ({
  height: "100%",
  alignItems: "center",
  gap: theme.spacing(1),
}));

const getVisibility = ({ hiddenByParent, settings }: StoreCatalogSection) =>
  settings.hidden ? "true" : hiddenByParent ? "byParent" : "false";

interface MenusSectionsProps {
  canViewAuditLog?: boolean;
  canWrite?: boolean;
  loading?: boolean;
  organizationSlug?: string;
  rows?: StoreCatalogSection[];
}

const MenusSections = ({
  canViewAuditLog = false,
  canWrite = false,
  loading = false,
  organizationSlug = "",
  rows: initialRows = [],
}: MenusSectionsProps) => {
  const apiRef = useGridApiRef();

  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const locale = useLocale();

  const tCatalog = useTranslations("catalog");
  const tCommon = useTranslations("common");
  const tMenus = useTranslations("menus");

  const {
    data: { data: rows } = { data: initialRows },
    isValidating,
    mutate,
  } = useSWR<Pick<StoreCatalogSectionListResponse, "data">>(
    !loading && `/api/organizations/${organizationSlug}/catalog/sections`,
    {
      fallbackData: { data: initialRows },
      onSuccess: () => {
        setTimeout(() => {
          apiRef.current?.autosizeColumns(autosizeOptions);
        }, 0);
      },
    },
  );

  const { data: stations } = useSWR<KitchenStation[]>(
    !loading && `/api/organizations/${organizationSlug}/kitchen-stations`,
  );

  // 只有一個工作站時不需要指定，跟編輯視窗一樣不顯示
  const stationNames = useMemo(
    () =>
      stations && stations.length > 1
        ? new Map(stations.map(({ id, name }) => [id, name]))
        : undefined,
    [stations],
  );

  const sectionNames = useMemo(
    () => new Map(rows.map(({ id, name }) => [id, localize(name, locale)])),
    [locale, rows],
  );

  const handleUpdateSection = useCallback(
    (section: StoreCatalogSection) => {
      setDialog({
        content: (
          <UpdateMenuSectionDialog
            mutate={mutate}
            organizationSlug={organizationSlug}
            section={section}
          />
        ),
        formId: "update-section-form",
        open: true,
        title: tMenus("sections.actions.updateSection.title"),
      });
    },
    [mutate, organizationSlug, setDialog, tMenus],
  );

  const columns = useMemo<GridColDef[]>(
    () => [
      ...(canViewAuditLog || canWrite
        ? [
            {
              disableColumnMenu: true,
              disableExport: true,
              field: "actions",
              filterable: false,
              headerName: tMenus("sections.actions.label"),
              renderCell: ({
                row,
              }: GridRenderCellParams<StoreCatalogSection>) => (
                <ActionsStack direction="row">
                  {canWrite && (
                    <Tooltip
                      title={tMenus("sections.actions.updateSection.title")}
                    >
                      <IconButton
                        onClick={() => handleUpdateSection(row)}
                        size="small"
                      >
                        <Edit fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  )}
                  {canViewAuditLog && <AuditLogButton resourceId={row.id} />}
                </ActionsStack>
              ),
              resizable: false,
              sortable: false,
            },
          ]
        : []),
      {
        field: "name",
        headerName: tMenus("sections.name.label"),
        valueGetter: (_value: unknown, row: StoreCatalogSection) =>
          localize(row.name, locale),
      },
      {
        field: "parentCatalogSectionId",
        headerName: tCatalog("sections.parent.label"),
        renderCell: renderEmptyableCell,
        valueGetter: (value: StoreCatalogSection["parentCatalogSectionId"]) =>
          value && sectionNames.get(value),
      },
      {
        field: "hidden",
        headerName: tMenus("sections.hidden.status"),
        renderCell: ({ row }: GridRenderCellParams<StoreCatalogSection>) => (
          <Chip
            color={getVisibility(row) === "false" ? "success" : "default"}
            label={tMenus(`sections.hidden.options.${getVisibility(row)}`)}
            size="small"
            variant="outlined"
          />
        ),
        valueGetter: (_value: unknown, row: StoreCatalogSection) =>
          tMenus(`sections.hidden.options.${getVisibility(row)}`),
      },
      ...(stationNames
        ? [
            {
              field: "kitchenStationId",
              headerName: `${tMenus("kitchenStation.label")} ${tCommon("optional")}`,
              renderCell: renderEmptyableCell,
              valueGetter: (
                _value: unknown,
                { settings }: StoreCatalogSection,
              ) =>
                settings.kitchenStationId &&
                stationNames.get(settings.kitchenStationId),
            },
          ]
        : []),
      {
        field: "ownerOrganizationId",
        headerName: tCatalog("sections.scope.label"),
        valueGetter: (value: StoreCatalogSection["ownerOrganizationId"]) =>
          tCatalog(
            value === null
              ? "sections.scope.brand"
              : "sections.scope.exclusive",
          ),
      },
      {
        field: "description",
        headerName: `${tMenus("sections.description.label")} ${tCommon("optional")}`,
        maxWidth: 320,
        renderCell: renderEmptyableCell,
        valueGetter: (_value: unknown, row: StoreCatalogSection) =>
          localize(row.description, locale),
      },
      {
        field: "updatedAt",
        headerName: tMenus("updatedAt"),
        type: "dateTime",
        valueFormatter: (value: Date) => format.dateTime(value, "short"),
        valueGetter: (value: string) => new Date(value),
      },
    ],
    [
      canViewAuditLog,
      canWrite,
      format,
      handleUpdateSection,
      locale,
      sectionNames,
      stationNames,
      tCatalog,
      tCommon,
      tMenus,
    ],
  );

  return (
    <DataGrid
      {...DATA_GRID_PROPS}
      apiRef={apiRef}
      columns={columns}
      loading={loading || isValidating}
      rows={rows}
    />
  );
};

export default MenusSections;
