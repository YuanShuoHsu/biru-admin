"use client";

import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useCallback, useMemo } from "react";
import useSWR from "swr";

import PartnerDialog, { PARTNER_FORM_ID } from "./PartnerDialog";

import AuditLogButton from "@/components/AuditLogButton";
import DataGrid from "@/components/DataGrid";
import EmptyCell, { renderEmptyableCell } from "@/components/EmptyCell";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";

import { useFormatCommission } from "@/hooks/useFormatCommission";

import { Add, ConfirmationNumber, Delete, Edit } from "@mui/icons-material";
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

import type { Partner } from "@/types/partners";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

const ActionsStack = styled(Stack)(({ theme }) => ({
  height: "100%",
  alignItems: "center",
  gap: theme.spacing(1),
}));

const ChipsStack = styled(Stack)(({ theme }) => ({
  height: "100%",
  alignItems: "center",
  gap: theme.spacing(0.5),
}));

const ToolbarStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(2),
}));

interface PartnersProps {
  partners: Partner[];
}

const Partners = ({ partners }: PartnersProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const formatCommission = useFormatCommission();

  const apiRef = useGridApiRef();

  const tPartners = useTranslations("partners");

  const {
    data: rows = partners,
    isValidating,
    mutate,
  } = useSWR<Partner[]>("/api/partners", fetcher, {
    fallbackData: partners,
    onSuccess: () => {
      setTimeout(() => {
        apiRef.current?.autosizeColumns(autosizeOptions);
      }, 0);
    },
  });

  const openDialog = useCallback(
    (partner: Partner | null) => {
      setDialog({
        content: <PartnerDialog mutate={mutate} partner={partner} />,
        formId: PARTNER_FORM_ID,
        open: true,
        title: tPartners(`list.actions.${partner ? "update" : "create"}.title`),
      });
    },
    [mutate, setDialog, tPartners],
  );

  const handleDelete = useCallback(
    ({ id, name }: Partner) => {
      setDialog({
        content: (
          <DialogContentText>
            {tPartners.rich("list.actions.delete.confirm", {
              bold: (chunks) => <strong>{chunks}</strong>,
              name,
            })}
          </DialogContentText>
        ),
        onConfirm: async () => {
          try {
            await fetcher(`/api/partners/${id}`, { method: "DELETE" });

            enqueueSnackbar(
              tPartners("list.actions.delete.success", { name }),
              { variant: "success" },
            );
          } catch (error) {
            enqueueSnackbar(getErrorMessage(error), { variant: "error" });
          }

          mutate();
        },
        open: true,
        title: tPartners("list.actions.delete.title"),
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
        renderCell: ({ row }: GridRenderCellParams<Partner>) => (
          <ActionsStack direction="row">
            <Tooltip title={tPartners("list.actions.update.title")}>
              <IconButton onClick={() => openDialog(row)} size="small">
                <Edit fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title={tPartners("list.manageCodes")}>
              <IconButton href={`/partners/list/${row.id}`} size="small">
                <ConfirmationNumber fontSize="small" />
              </IconButton>
            </Tooltip>
            <AuditLogButton resourceId={row.id} />
            <Tooltip title={tPartners("list.actions.delete.title")}>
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
        field: "commissionPlan",
        headerName: tPartners("list.commissionPlan.label"),
        valueGetter: ({
          commissionType,
          commissionValue,
          name,
        }: Partner["commissionPlan"]) =>
          `${name} (${formatCommission(commissionType, commissionValue)})`,
      },
      {
        field: "codes",
        headerName: tPartners("codes.label"),
        renderCell: ({ row: { codes } }: GridRenderCellParams<Partner>) =>
          codes.length ? (
            <ChipsStack direction="row">
              {codes.map(({ code, disabledAt, id }) => (
                <Chip
                  color={disabledAt ? "default" : "success"}
                  key={id}
                  label={code}
                  size="small"
                  variant="outlined"
                />
              ))}
            </ChipsStack>
          ) : (
            <EmptyCell />
          ),
        valueGetter: (codes: Partner["codes"]) =>
          format.list(codes.map(({ code }) => code)),
      },
      {
        field: "payeeType",
        headerName: tPartners("list.payeeType.label"),
        valueFormatter: (value: Partner["payeeType"]) =>
          tPartners(`list.payeeType.${value}`),
      },
      {
        field: "contact",
        headerName: tPartners("list.contact.label"),
        renderCell: renderEmptyableCell,
      },
      {
        field: "note",
        headerName: tPartners("list.note.label"),
        renderCell: renderEmptyableCell,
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
          {tPartners("list.actions.create.title")}
        </Button>
        <Typography color="textSecondary" variant="body2">
          {tPartners("list.description")}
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

export default Partners;
