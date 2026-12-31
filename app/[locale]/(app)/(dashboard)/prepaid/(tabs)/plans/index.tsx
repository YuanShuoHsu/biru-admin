"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useCallback, useMemo } from "react";
import useSWR from "swr";

import PrepaidPlanDialog, { PREPAID_PLAN_FORM_ID } from "./PrepaidPlanDialog";
import PrepaidSettingField from "./PrepaidSettingField";

import AuditLogButton from "@/components/AuditLogButton";
import DataGrid from "@/components/DataGrid";
import { renderEmptyableCell } from "@/components/EmptyCell";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";

import { useFormatMoney } from "@/hooks/useFormatMoney";

import { Add, Delete, Edit } from "@mui/icons-material";
import {
  Button,
  Chip,
  DialogContentText,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import {
  type GridColDef,
  type GridRenderCellParams,
  useGridApiRef,
} from "@mui/x-data-grid";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { OrganizationResponse } from "@/types/organizations";
import type {
  PrepaidPlan,
  PrepaidPlanListResponse,
  PrepaidSetting,
} from "@/types/prepaid";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";
import { localize } from "@/utils/locale";

const ActionsStack = styled(Stack)(({ theme }) => ({
  height: "100%",
  alignItems: "center",
  gap: theme.spacing(1),
}));

const ToolbarStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(2),
}));

const STATUS_COLORS = {
  active: "success",
  discontinued: "warning",
  inactive: "default",
} as const;

type PlanStatus = keyof typeof STATUS_COLORS;

const PLAN_STATUSES: PlanStatus[] = ["active", "inactive", "discontinued"];

const getPlanStatus = ({
  isActive,
  isCatalogItemDiscontinued,
}: PrepaidPlan): PlanStatus => {
  if (!isActive) return "inactive";

  return isCatalogItemDiscontinued ? "discontinued" : "active";
};

interface PrepaidPlansProps {
  organizations: OrganizationResponse[];
  plans: PrepaidPlanListResponse;
  setting: PrepaidSetting;
}

const PrepaidPlans = ({ organizations, plans, setting }: PrepaidPlansProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const formatMoney = useFormatMoney();

  const locale = useLocale();

  const apiRef = useGridApiRef();

  const tPrepaid = useTranslations("prepaid");

  const {
    data: { data: rows } = plans,
    isValidating,
    mutate,
  } = useSWR<PrepaidPlanListResponse>("/api/prepaid-plans", fetcher, {
    fallbackData: plans,
    onSuccess: () => {
      setTimeout(() => {
        apiRef.current?.autosizeColumns(autosizeOptions);
      }, 0);
    },
  });

  const openDialog = useCallback(
    (plan: PrepaidPlan | null) => {
      setDialog({
        content: <PrepaidPlanDialog mutate={mutate} plan={plan} />,
        formId: PREPAID_PLAN_FORM_ID,
        open: true,
        title: tPrepaid(`plans.actions.${plan ? "update" : "create"}.title`),
      });
    },
    [mutate, setDialog, tPrepaid],
  );

  const handleDelete = useCallback(
    ({ id, name: planName }: PrepaidPlan) => {
      const name = localize(planName, locale);

      setDialog({
        content: (
          <DialogContentText>
            {tPrepaid.rich("plans.actions.delete.confirm", {
              bold: (chunks) => <strong>{chunks}</strong>,
              name,
            })}
          </DialogContentText>
        ),
        onConfirm: async () => {
          try {
            await fetcher(`/api/prepaid-plans/${id}`, { method: "DELETE" });

            enqueueSnackbar(
              tPrepaid("plans.actions.delete.success", { name }),
              { variant: "success" },
            );
          } catch (error) {
            enqueueSnackbar(getErrorMessage(error), { variant: "error" });
          }

          mutate();
        },
        open: true,
        title: tPrepaid("plans.actions.delete.title"),
      });
    },
    [locale, mutate, setDialog, tPrepaid],
  );

  const columns = useMemo<GridColDef[]>(
    () => [
      {
        disableColumnMenu: true,
        disableExport: true,
        field: "actions",
        filterable: false,
        headerName: tPrepaid("actions"),
        renderCell: ({ row }: GridRenderCellParams<PrepaidPlan>) => (
          <ActionsStack direction="row">
            <Tooltip title={tPrepaid("plans.actions.update.title")}>
              <IconButton onClick={() => openDialog(row)} size="small">
                <Edit fontSize="small" />
              </IconButton>
            </Tooltip>
            <AuditLogButton resourceId={row.id} />
            <Tooltip title={tPrepaid("plans.actions.delete.title")}>
              <IconButton
                color="error"
                onClick={() => handleDelete(row)}
                size="small"
              >
                <Delete fontSize="small" />
              </IconButton>
            </Tooltip>
          </ActionsStack>
        ),
        resizable: false,
        sortable: false,
      },
      {
        field: "name",
        headerName: tPrepaid("plans.name.label"),
        valueGetter: (value: PrepaidPlan["name"]) => localize(value, locale),
      },
      {
        field: "catalogItem",
        headerName: tPrepaid("plans.catalogItem.label"),
        valueGetter: ({ name }: PrepaidPlan["catalogItem"]) =>
          localize(name, locale),
      },
      {
        field: "redemptionStores",
        headerName: tPrepaid("plans.redemptionStores"),
        renderCell: renderEmptyableCell,
        valueGetter: (value: PrepaidPlan["redemptionStores"]) =>
          format.list(
            value.map(({ name }) => name),
            "enumeration",
          ),
      },
      {
        field: "paidQuantity",
        headerName: tPrepaid("plans.paidQuantity"),
        type: "number",
      },
      {
        field: "giftQuantity",
        headerName: tPrepaid("plans.giftQuantity"),
        type: "number",
      },
      {
        field: "unitPrice",
        headerName: tPrepaid("unitPrice"),
        type: "number",
        valueFormatter: (value: number) => formatMoney(value, null),
        valueGetter: (value: string) => Number(value),
      },
      {
        field: "total",
        headerName: tPrepaid("plans.total"),
        type: "number",
        valueFormatter: (value: number) => formatMoney(value, null),
        valueGetter: (_value, { paidQuantity, unitPrice }: PrepaidPlan) =>
          paidQuantity * Number(unitPrice),
      },
      {
        field: "isActive",
        headerName: tPrepaid("plans.isActive.label"),
        renderCell: ({
          formattedValue,
          value,
        }: GridRenderCellParams<PrepaidPlan, PlanStatus>) =>
          value && (
            <Chip
              color={STATUS_COLORS[value]}
              label={formattedValue}
              size="small"
              variant="outlined"
            />
          ),
        type: "singleSelect",
        valueFormatter: (value: PlanStatus) =>
          tPrepaid(`plans.isActive.${value}`),
        valueGetter: (_value, row: PrepaidPlan) => getPlanStatus(row),
        valueOptions: PLAN_STATUSES.map((value) => ({
          label: tPrepaid(`plans.isActive.${value}`),
          value,
        })),
      },
      {
        field: "createdAt",
        headerName: tPrepaid("plans.createdAt"),
        type: "dateTime",
        valueFormatter: (value: Date) => format.dateTime(value, "short"),
        valueGetter: (value: string) => new Date(value),
      },
      {
        field: "updatedAt",
        headerName: tPrepaid("plans.updatedAt"),
        type: "dateTime",
        valueFormatter: (value: Date) => format.dateTime(value, "short"),
        valueGetter: (value: string) => new Date(value),
      },
    ],
    [format, formatMoney, handleDelete, locale, openDialog, tPrepaid],
  );

  return (
    <>
      <PrepaidSettingField organizations={organizations} setting={setting} />
      <ToolbarStack direction="row">
        <Button
          onClick={() => openDialog(null)}
          size="small"
          startIcon={<Add />}
          variant="contained"
        >
          {tPrepaid("plans.actions.create.title")}
        </Button>
        <Typography color="textSecondary" variant="body2">
          {tPrepaid("plans.description")}
        </Typography>
      </ToolbarStack>
      <DataGrid
        {...DATA_GRID_PROPS}
        apiRef={apiRef}
        columns={columns}
        loading={isValidating}
        rows={rows}
      />
    </>
  );
};

export default PrepaidPlans;
