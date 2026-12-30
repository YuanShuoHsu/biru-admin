"use client";

import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useCallback, useMemo } from "react";
import useSWR from "swr";

import PaymentDialog, { PAYMENT_FORM_ID } from "./PaymentDialog";

import DataGrid from "@/components/DataGrid";
import EmptyCell from "@/components/EmptyCell";

import { autosizeOptions, DATA_GRID_PROPS } from "@/constants/dataGrid";
import { STORE_TIMEZONE } from "@/constants/timezone";

import { useCsvDownload } from "@/hooks/useCsvDownload";
import { useFormatMoney } from "@/hooks/useFormatMoney";
import { useUpdateQuery } from "@/hooks/useUpdateQuery";

import { apiClient } from "@/lib/api-client";

import { Download, Paid, Undo } from "@mui/icons-material";
import {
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
import { DatePicker } from "@mui/x-date-pickers/DatePicker";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { PartnerSettlement } from "@/types/partners";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

import { toStoreDate } from "@/app/[locale]/(app)/(dashboard)/reports/definitions";

const AMOUNT_FIELDS = [
  "commission",
  "clawback",
  "carriedOver",
  "payable",
  "withholdingTax",
  "healthSupplement",
  "netPay",
] as const;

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

interface PartnerSettlementsProps {
  settlements: PartnerSettlement[];
  year: string;
}

const PartnerSettlements = ({ settlements, year }: PartnerSettlementsProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const formatMoney = useFormatMoney();

  const apiRef = useGridApiRef();

  const updateQuery = useUpdateQuery();

  const { download, downloading } = useCsvDownload();

  const tPartners = useTranslations("partners");

  const {
    data: rows = settlements,
    isValidating,
    mutate,
  } = useSWR<PartnerSettlement[]>(
    `/api/partner-settlements?year=${year}`,
    fetcher,
    {
      fallbackData: settlements,
      onSuccess: () => {
        setTimeout(() => {
          apiRef.current?.autosizeColumns(autosizeOptions);
        }, 0);
      },
    },
  );

  const formatMonth = useCallback(
    (month: string) =>
      format.dateTime(toStoreDate(`${month}-01`).toDate(), {
        month: "long",
        timeZone: STORE_TIMEZONE,
        year: "numeric",
      }),
    [format],
  );

  const handlePay = useCallback(
    (settlement: PartnerSettlement) =>
      setDialog({
        content: <PaymentDialog mutate={mutate} settlement={settlement} />,
        formId: PAYMENT_FORM_ID,
        open: true,
        title: tPartners("settlements.actions.pay.title"),
      }),
    [mutate, setDialog, tPartners],
  );

  const handleCancelPayment = useCallback(
    ({ id, month, partnerName: name }: PartnerSettlement) =>
      setDialog({
        content: (
          <DialogContentText>
            {tPartners.rich("settlements.actions.cancelPayment.confirm", {
              bold: (chunks) => <strong>{chunks}</strong>,
              month: formatMonth(month),
              name,
            })}
          </DialogContentText>
        ),
        onConfirm: async () => {
          try {
            await apiClient.DELETE(
              "/api/partner-settlements/{settlementId}/payment",
              { params: { path: { settlementId: id } } },
            );

            enqueueSnackbar(
              tPartners("settlements.actions.cancelPayment.success", { name }),
              { variant: "success" },
            );
          } catch (error) {
            enqueueSnackbar(getErrorMessage(error), { variant: "error" });
          }

          mutate();
        },
        open: true,
        title: tPartners("settlements.actions.cancelPayment.title"),
      }),
    [formatMonth, mutate, setDialog, tPartners],
  );

  const columns = useMemo<GridColDef[]>(
    () => [
      {
        disableColumnMenu: true,
        disableExport: true,
        field: "actions",
        filterable: false,
        headerName: tPartners("actions"),
        renderCell: ({ row }: GridRenderCellParams<PartnerSettlement>) => (
          <ActionsStack direction="row">
            {row.paidOn ? (
              <Tooltip
                title={tPartners("settlements.actions.cancelPayment.title")}
              >
                <IconButton
                  onClick={() => handleCancelPayment(row)}
                  size="small"
                >
                  <Undo fontSize="small" />
                </IconButton>
              </Tooltip>
            ) : (
              <Tooltip title={tPartners("settlements.actions.pay.title")}>
                <span>
                  <IconButton
                    aria-label={tPartners("settlements.actions.pay.title")}
                    color="primary"
                    disabled={!row.payable}
                    onClick={() => handlePay(row)}
                    size="small"
                  >
                    <Paid fontSize="small" />
                  </IconButton>
                </span>
              </Tooltip>
            )}
            <Tooltip title={tPartners("settlements.exportItems")}>
              <span>
                <IconButton
                  aria-label={tPartners("settlements.exportItems")}
                  disabled={downloading}
                  onClick={() =>
                    download(
                      `/api/partner-settlements/${row.id}/items.csv`,
                      `${row.partnerName}-${row.month}`,
                    )
                  }
                  size="small"
                >
                  <Download fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
          </ActionsStack>
        ),
        resizable: false,
        sortable: false,
      },
      {
        field: "month",
        headerName: tPartners("settlements.month"),
        valueFormatter: (value: string) => formatMonth(value),
      },
      { field: "partnerName", headerName: tPartners("settlements.partner") },
      {
        field: "paidOn",
        headerName: tPartners("settlements.paidOn.label"),
        renderCell: ({
          row: { paidOn, payable },
        }: GridRenderCellParams<PartnerSettlement>) =>
          paidOn ? (
            format.dateTime(new Date(paidOn), "date")
          ) : payable ? (
            <Chip
              color="warning"
              label={tPartners("settlements.paidOn.unpaid")}
              size="small"
              variant="outlined"
            />
          ) : (
            <EmptyCell />
          ),
      },
      ...AMOUNT_FIELDS.map((field) => ({
        field,
        headerName: tPartners(`settlements.${field}`),
        type: "number" as const,
        valueFormatter: (
          value: number | null,
          { currency }: PartnerSettlement,
        ) => (value === null ? "" : formatMoney(value, currency)),
      })),
      {
        field: "payeeType",
        headerName: tPartners("list.payeeType.label"),
        valueFormatter: (value: PartnerSettlement["payeeType"]) =>
          tPartners(`list.payeeType.${value}`),
      },
    ],
    [
      download,
      downloading,
      format,
      formatMoney,
      formatMonth,
      handleCancelPayment,
      handlePay,
      tPartners,
    ],
  );

  return (
    <>
      <ToolbarStack direction="row">
        <DatePicker
          disableFuture
          label={tPartners("settlements.year")}
          minDate={toStoreDate("2000-01-01")}
          onChange={(value, { validationError }) => {
            if (!validationError && value?.isValid())
              updateQuery({ year: value.format("YYYY") });
          }}
          timezone={STORE_TIMEZONE}
          value={toStoreDate(`${year}-01-01`)}
          views={["year"]}
        />
      </ToolbarStack>
      <Typography color="textSecondary" variant="body2">
        {tPartners("settlements.description")}
      </Typography>
      <DataGrid
        {...DATA_GRID_PROPS}
        apiRef={apiRef}
        columns={columns}
        loading={isValidating}
        rows={rows}
        slotProps={{
          ...DATA_GRID_PROPS.slotProps,
          toolbar: {
            exportingCsv: downloading,
            onExportCsv: (fileName) =>
              download(
                `/api/partner-settlements/export.csv?year=${year}`,
                fileName,
              ),
          },
        }}
      />
    </>
  );
};

export default PartnerSettlements;
