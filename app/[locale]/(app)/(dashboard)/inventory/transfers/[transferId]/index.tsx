"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useMemo } from "react";
import useSWR, { useSWRConfig } from "swr";

import TransferStatusChip from "../../TransferStatusChip";
import ReceiveTransferDialog, {
  RECEIVE_TRANSFER_FORM_ID,
} from "./ReceiveTransferDialog";

import DataGrid from "@/components/DataGrid";
import DetailsCard from "@/components/DetailsCard";
import EmptyCell, { renderEmptyableCell } from "@/components/EmptyCell";

import { DATA_GRID_PROPS } from "@/constants/dataGrid";
import { PLATFORM_TIMEZONE } from "@/constants/timezone";

import { awaitingTransfersKey } from "@/hooks/useAwaitingTransferCount";
import { useFormatMoney } from "@/hooks/useFormatMoney";

import { Block, MoveToInbox } from "@mui/icons-material";
import { Alert, Button, DialogContentText, Link, Stack } from "@mui/material";
import { styled } from "@mui/material/styles";
import type { GridColDef, GridRenderCellParams } from "@mui/x-data-grid";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  InventoryTransfer,
  InventoryTransferItem,
} from "@/types/inventory";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";
import { getHref } from "@/utils/href";
import { localize } from "@/utils/locale";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

const ActionsStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(1),
}));

interface InventoryTransferDetailProps {
  canCreate: boolean;
  canViewPurchasing: boolean;
  currency: string | null | undefined;
  organizationSlug: string;
  transfer: InventoryTransfer;
}

const InventoryTransferDetail = ({
  canCreate,
  canViewPurchasing,
  currency,
  organizationSlug,
  transfer: initialTransfer,
}: InventoryTransferDetailProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const formatMoney = useFormatMoney();

  const locale = useLocale();

  const tCommon = useTranslations("common");
  const tInventory = useTranslations("inventory");

  const { mutate: mutateKey } = useSWRConfig();

  const path = `/api/organizations/${organizationSlug}/inventory/transfers/${initialTransfer.id}`;

  const { data: transfer = initialTransfer, mutate } = useSWR(
    path,
    (url: string) => fetcher<InventoryTransfer>(url),
    { fallbackData: initialTransfer },
  );

  const { direction, status } = transfer;

  const heldItems =
    status === "inTransit"
      ? transfer.items.filter(({ lots }) => lots.some(({ held }) => held))
      : [];

  const handleReceive = () =>
    setDialog({
      content: (
        <ReceiveTransferDialog
          onError={() => void mutate()}
          onReceived={(received) => {
            void mutate(received, { revalidate: false });
            void mutateKey(awaitingTransfersKey(organizationSlug));
          }}
          organizationSlug={organizationSlug}
          transfer={transfer}
        />
      ),
      formId: RECEIVE_TRANSFER_FORM_ID,
      open: true,
      title: tCommon("titleWithTarget", {
        target: transfer.storeName,
        title: tInventory("transfers.actions.receive.title"),
      }),
    });

  const handleCancel = () =>
    setDialog({
      content: (
        <DialogContentText>
          {tInventory("transfers.actions.cancel.confirm")}
        </DialogContentText>
      ),
      onConfirm: async () => {
        try {
          const cancelled = await fetcher<InventoryTransfer>(`${path}/cancel`, {
            method: "POST",
          });

          enqueueSnackbar(tInventory("transfers.actions.cancel.success"), {
            variant: "success",
          });

          void mutate(cancelled, { revalidate: false });
        } catch (error) {
          enqueueSnackbar(getErrorMessage(error), { variant: "error" });

          void mutate();
        }
      },
      open: true,
      title: tCommon("titleWithTarget", {
        target: transfer.storeName,
        title: tInventory("transfers.actions.cancel.title"),
      }),
    });

  const formatDateTime = (value: string | null) =>
    value ? format.dateTime(new Date(value), "short") : <EmptyCell />;

  const items = [
    {
      key: "direction",
      label: tInventory("transfers.direction.label"),
      value: tInventory(`transfers.direction.options.${direction}`),
    },
    {
      key: "storeName",
      label: tInventory("transfers.storeName.label"),
      value: transfer.storeName,
    },
    {
      key: "status",
      label: tInventory("transfers.status.label"),
      value: <TransferStatusChip direction={direction} status={status} />,
    },
    ...(canViewPurchasing
      ? [
          {
            key: "totalCost",
            label: tInventory("transfers.totalCost.label"),
            value:
              transfer.totalCost == null
                ? tInventory("transfers.totalCost.unavailable")
                : formatMoney(Number(transfer.totalCost), currency, {
                    maximumFractionDigits: 2,
                  }),
          },
        ]
      : []),
    {
      key: "sentAt",
      label: tInventory("transfers.sentAt.label"),
      value: formatDateTime(transfer.sentAt),
    },
    {
      key: "sentByName",
      label: tInventory("transfers.sentByName.label"),
      value: transfer.sentByName ?? tCommon("deletedAccount"),
    },
    ...(direction === "out"
      ? [
          {
            key: "sentByEmail",
            label: tInventory("transfers.sentByEmail.label"),
            value: transfer.sentByEmail || <EmptyCell />,
          },
        ]
      : []),
    {
      key: "note",
      label: tInventory("transfers.note.label"),
      value: transfer.note || <EmptyCell />,
    },
    ...(status === "received"
      ? [
          {
            key: "receivedAt",
            label: tInventory("transfers.receivedAt.label"),
            value: formatDateTime(transfer.receivedAt),
          },
          {
            key: "receivedByName",
            label: tInventory("transfers.receivedByName.label"),
            value: transfer.receivedByName ?? tCommon("deletedAccount"),
          },
          ...(direction === "in"
            ? [
                {
                  key: "receivedByEmail",
                  label: tInventory("transfers.receivedByEmail.label"),
                  value: transfer.receivedByEmail || <EmptyCell />,
                },
              ]
            : []),
          {
            key: "receivedNote",
            label: tInventory("transfers.receivedNote.label"),
            value: transfer.receivedNote || <EmptyCell />,
          },
        ]
      : []),
    ...(status === "cancelled"
      ? [
          {
            key: "cancelledAt",
            label: tInventory("transfers.cancelledAt.label"),
            value: formatDateTime(transfer.cancelledAt),
          },
          {
            key: "cancelledByName",
            label: tInventory("transfers.cancelledByName.label"),
            value: transfer.cancelledByName ?? tCommon("deletedAccount"),
          },
          ...(direction === "out"
            ? [
                {
                  key: "cancelledByEmail",
                  label: tInventory("transfers.cancelledByEmail.label"),
                  value: transfer.cancelledByEmail || <EmptyCell />,
                },
              ]
            : []),
        ]
      : []),
  ];

  const columns = useMemo<GridColDef[]>(() => {
    const formatQuantity = (
      value: string | null,
      { unitCode }: InventoryTransferItem,
    ) =>
      value === null
        ? ""
        : `${format.number(Number(value), { maximumFractionDigits: 3 })} ${tInventory(`units.${unitCode}`)}`;

    return [
      {
        field: "ingredientName",
        headerName: tInventory("ingredients.name.label"),
        renderCell: ({
          formattedValue,
          row: { ingredientId },
        }: GridRenderCellParams<InventoryTransferItem>) =>
          ingredientId ? (
            <Link
              href={getHref(`/inventory/ingredients/${ingredientId}/lots`, {
                organization: organizationSlug,
              })}
              underline="hover"
            >
              {formattedValue}
            </Link>
          ) : undefined,
        valueGetter: (value: InventoryTransferItem["ingredientName"]) =>
          localize(value, locale),
      },
      {
        field: "quantity",
        headerName: tInventory("transfers.quantity.label"),
        type: "number",
        valueFormatter: formatQuantity,
      },
      ...(status === "received"
        ? [
            {
              field: "receivedQuantity",
              headerName: tInventory("transfers.receivedQuantity.label"),
              type: "number" as const,
              valueFormatter: formatQuantity,
            },
            {
              field: "shortageReason",
              headerName: tInventory("transfers.shortageReason.label"),
              renderCell: renderEmptyableCell,
              valueFormatter: (
                value: InventoryTransferItem["shortageReason"],
              ) =>
                value
                  ? tInventory(`transfers.shortageReason.options.${value}`)
                  : "",
            },
          ]
        : []),
      ...(canViewPurchasing
        ? [
            {
              field: "cost",
              headerName: tInventory("transfers.cost.label"),
              renderCell: renderEmptyableCell,
              type: "number" as const,
              valueFormatter: (value: InventoryTransferItem["cost"]) =>
                value == null
                  ? ""
                  : formatMoney(Number(value), currency, {
                      maximumFractionDigits: 2,
                    }),
            },
          ]
        : []),
      {
        field: "lots",
        headerName: tInventory("lots.label"),
        renderCell: renderEmptyableCell,
        valueGetter: (
          value: InventoryTransferItem["lots"],
          row: InventoryTransferItem,
        ) =>
          value
            .map(({ expiresOn, openedAt, quantity, supplierLotNumber }) => {
              const details = [
                expiresOn
                  ? tInventory("transfers.lots.expiresOn", {
                      date: format.dateTime(
                        dayjs.tz(expiresOn, PLATFORM_TIMEZONE).toDate(),
                        "date",
                      ),
                    })
                  : tInventory("transfers.lots.noExpiry"),
                ...(supplierLotNumber
                  ? [
                      tInventory("transfers.lots.supplierLotNumber", {
                        number: supplierLotNumber,
                      }),
                    ]
                  : []),
                ...(openedAt ? [tInventory("transfers.lots.opened")] : []),
              ].join(tCommon("delimiter"));

              return `${formatQuantity(quantity, row)}${tCommon("parenthesisOpen")}${details}${tCommon("parenthesisClose")}`;
            })
            .join(tCommon("delimiter")),
      },
    ];
  }, [
    canViewPurchasing,
    currency,
    format,
    formatMoney,
    locale,
    organizationSlug,
    status,
    tCommon,
    tInventory,
  ]);

  return (
    <>
      {canCreate && status === "inTransit" && (
        <ActionsStack direction="row">
          {direction === "in" ? (
            <Button
              onClick={handleReceive}
              size="small"
              startIcon={<MoveToInbox />}
              variant="contained"
            >
              {tInventory("transfers.actions.receive.title")}
            </Button>
          ) : (
            <Button
              onClick={handleCancel}
              size="small"
              startIcon={<Block />}
              variant="outlined"
            >
              {tInventory("transfers.actions.cancel.title")}
            </Button>
          )}
        </ActionsStack>
      )}
      {heldItems.length > 0 && (
        <Alert severity="warning">
          {tInventory(`transfers.held.${direction}`, {
            items: format.list(
              heldItems.map(({ ingredientName }) =>
                localize(ingredientName, locale),
              ),
            ),
          })}
        </Alert>
      )}
      <DetailsCard items={items} />
      <DataGrid
        {...DATA_GRID_PROPS}
        columns={columns}
        disableColumnFilter
        disableColumnMenu
        disableColumnSorting
        key={status}
        rows={transfer.items}
      />
    </>
  );
};

export default InventoryTransferDetail;
