"use client";

import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useCallback, useMemo } from "react";
import useSWR from "swr";

import PartnerCommissionPlanDialog, {
  PARTNER_COMMISSION_PLAN_FORM_ID,
} from "./PartnerCommissionPlanDialog";

import AuditLogButton from "@/components/AuditLogButton";
import DataGrid from "@/components/DataGrid";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";

import { useFormatCommission } from "@/hooks/useFormatCommission";

import { Add, Delete, Edit } from "@mui/icons-material";
import {
  Button,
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

import type { PartnerCommissionPlan } from "@/types/partners";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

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

interface PartnerCommissionPlansProps {
  plans: PartnerCommissionPlan[];
}

const PartnerCommissionPlans = ({ plans }: PartnerCommissionPlansProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const formatCommission = useFormatCommission();

  const apiRef = useGridApiRef();

  const tPartners = useTranslations("partners");

  const {
    data: rows = plans,
    isValidating,
    mutate,
  } = useSWR<PartnerCommissionPlan[]>(
    "/api/partner-commission-plans",
    fetcher,
    {
      fallbackData: plans,
      onSuccess: () => {
        setTimeout(() => {
          apiRef.current?.autosizeColumns(autosizeOptions);
        }, 0);
      },
    },
  );

  const openDialog = useCallback(
    (plan: PartnerCommissionPlan | null) => {
      setDialog({
        content: <PartnerCommissionPlanDialog mutate={mutate} plan={plan} />,
        formId: PARTNER_COMMISSION_PLAN_FORM_ID,
        open: true,
        title: tPartners(`plans.actions.${plan ? "update" : "create"}.title`),
      });
    },
    [mutate, setDialog, tPartners],
  );

  const handleDelete = useCallback(
    ({ id, name }: PartnerCommissionPlan) => {
      setDialog({
        content: (
          <DialogContentText>
            {tPartners.rich("plans.actions.delete.confirm", {
              bold: (chunks) => <strong>{chunks}</strong>,
              name,
            })}
          </DialogContentText>
        ),
        onConfirm: async () => {
          try {
            await fetcher(`/api/partner-commission-plans/${id}`, {
              method: "DELETE",
            });

            enqueueSnackbar(
              tPartners("plans.actions.delete.success", { name }),
              { variant: "success" },
            );
          } catch (error) {
            enqueueSnackbar(getErrorMessage(error), { variant: "error" });
          }

          mutate();
        },
        open: true,
        title: tPartners("plans.actions.delete.title"),
      });
    },
    [mutate, setDialog, tPartners],
  );

  const columns = useMemo<GridColDef[]>(
    () => [
      {
        disableColumnMenu: true,
        disableExport: true,
        field: "actions",
        filterable: false,
        headerName: tPartners("actions"),
        renderCell: ({ row }: GridRenderCellParams<PartnerCommissionPlan>) => (
          <ActionsStack direction="row">
            <Tooltip title={tPartners("plans.actions.update.title")}>
              <IconButton onClick={() => openDialog(row)} size="small">
                <Edit fontSize="small" />
              </IconButton>
            </Tooltip>
            <AuditLogButton resourceId={row.id} />
            <Tooltip title={tPartners("plans.actions.delete.title")}>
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
      { field: "name", headerName: tPartners("name.label") },
      {
        field: "commissionValue",
        headerName: tPartners("plans.commissionValue.label"),
        valueGetter: (
          _value,
          { commissionType, commissionValue }: PartnerCommissionPlan,
        ) => formatCommission(commissionType, commissionValue),
      },
      {
        field: "newCustomerCommissionValue",
        headerName: tPartners("plans.newCustomerCommissionValue.label"),
        valueGetter: (
          _value,
          { commissionType, newCustomerCommissionValue }: PartnerCommissionPlan,
        ) =>
          newCustomerCommissionValue === null
            ? tPartners("plans.newCustomerCommissionValue.same")
            : formatCommission(commissionType, newCustomerCommissionValue),
      },
      {
        field: "partnerCount",
        headerName: tPartners("plans.partnerCount"),
        type: "number",
      },
      {
        field: "createdAt",
        headerName: tPartners("createdAt"),
        type: "dateTime",
        valueFormatter: (value: Date) => format.dateTime(value, "short"),
        valueGetter: (value: string) => new Date(value),
      },
      {
        field: "updatedAt",
        headerName: tPartners("updatedAt"),
        type: "dateTime",
        valueFormatter: (value: Date) => format.dateTime(value, "short"),
        valueGetter: (value: string) => new Date(value),
      },
    ],
    [format, formatCommission, handleDelete, openDialog, tPartners],
  );

  return (
    <>
      <ToolbarStack direction="row">
        <Button
          onClick={() => openDialog(null)}
          size="small"
          startIcon={<Add />}
          variant="contained"
        >
          {tPartners("plans.actions.create.title")}
        </Button>
        <Typography color="textSecondary" variant="body2">
          {tPartners("plans.description")}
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

export default PartnerCommissionPlans;
