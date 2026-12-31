"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useMemo, useState } from "react";
import useSWR from "swr";

import InventoryReceiptDialog, {
  INVENTORY_RECEIPT_FORM_ID,
} from "@/app/[locale]/(app)/(dashboard)/inventory/(tabs)/receipts/InventoryReceiptDialog";
import PurchaseOrderDialog from "@/app/[locale]/(app)/(dashboard)/inventory/PurchaseOrderDialog";

import DataGrid from "@/components/DataGrid";
import DetailsCard from "@/components/DetailsCard";
import EmptyCell, { renderEmptyableCell } from "@/components/EmptyCell";

import { DATA_GRID_PROPS } from "@/constants/dataGrid";
import { PURCHASE_ORDER_STATUS_COLORS } from "@/constants/inventory";
import { DEFAULT_PAGINATION_QUERY } from "@/constants/pagination";

import { useFormatMoney } from "@/hooks/useFormatMoney";

import { useRouter } from "@/i18n/navigation";

import {
  Block,
  Delete,
  Edit,
  MoveToInbox,
  PictureAsPdf,
  Send,
  TaskAlt,
} from "@mui/icons-material";
import {
  Button,
  Chip,
  DialogContentText,
  Stack,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import type { GridColDef } from "@mui/x-data-grid";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  PurchaseOrder,
  PurchaseOrderItem,
  PurchaseOrderUnorderedItem,
} from "@/types/inventory";

import {
  fetchFile,
  getExportFileName,
  saveFile,
  toExportDate,
} from "@/utils/dataGrid";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";
import { getHref } from "@/utils/href";
import { localize } from "@/utils/locale";

const ActionsStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(1),
}));

type PurchaseOrderTransition = "cancel" | "close" | "submit";

interface PurchaseOrderDetailProps {
  canDelete: boolean;
  canUpdate: boolean;
  canUpdateInventory: boolean;
  organizationSlug: string;
  purchaseOrder: PurchaseOrder;
}

const PurchaseOrderDetail = ({
  canDelete,
  canUpdate,
  canUpdateInventory,
  organizationSlug,
  purchaseOrder: initialPurchaseOrder,
}: PurchaseOrderDetailProps) => {
  const [loadingPdf, setLoadingPdf] = useState(false);

  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const formatMoney = useFormatMoney();

  const locale = useLocale();
  const router = useRouter();

  const tCommon = useTranslations("common");
  const tInventory = useTranslations("inventory");

  const path = `/api/organizations/${organizationSlug}/inventory/purchase-orders/${initialPurchaseOrder.id}`;

  const { data: purchaseOrder = initialPurchaseOrder, mutate } = useSWR(
    path,
    (url: string) => fetcher<PurchaseOrder>(url),
    { fallbackData: initialPurchaseOrder },
  );

  const { priceCurrency, status, supplierName } = purchaseOrder;

  const withSupplierName = (title: string) =>
    supplierName
      ? tCommon("titleWithTarget", { target: supplierName, title })
      : title;

  const handleTransition = (action: PurchaseOrderTransition) =>
    setDialog({
      content: (
        <DialogContentText>
          {tInventory(`purchaseOrders.actions.${action}.confirm`)}
        </DialogContentText>
      ),
      onConfirm: async () => {
        try {
          const updated = await fetcher<PurchaseOrder>(`${path}/${action}`, {
            method: "POST",
            ...(action === "submit" && {
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                expectedUpdatedAt: purchaseOrder.updatedAt,
              }),
            }),
          });

          enqueueSnackbar(
            tInventory(`purchaseOrders.actions.${action}.success`),
            { variant: "success" },
          );

          void mutate(updated, { revalidate: false });
        } catch (error) {
          enqueueSnackbar(getErrorMessage(error), { variant: "error" });

          void mutate();
        }
      },
      open: true,
      title: withSupplierName(
        tInventory(`purchaseOrders.actions.${action}.title`),
      ),
    });

  const handleUpdate = () =>
    setDialog({
      content: (
        <PurchaseOrderDialog
          onError={() => void mutate()}
          onSaved={(updated) => void mutate(updated, { revalidate: false })}
          organizationSlug={organizationSlug}
          purchaseOrder={purchaseOrder}
        />
      ),
      formId: "purchase-order-form",
      open: true,
      title: withSupplierName(
        tInventory("purchaseOrders.actions.update.title"),
      ),
    });

  const handleReceive = () =>
    setDialog({
      content: (
        <InventoryReceiptDialog
          canUpdateInventory={canUpdateInventory}
          canViewPurchasing
          mutate={() => void mutate()}
          organizationSlug={organizationSlug}
          purchaseOrder={purchaseOrder}
        />
      ),
      formId: INVENTORY_RECEIPT_FORM_ID,
      maxWidth: "md",
      open: true,
      title: withSupplierName(
        tInventory("purchaseOrders.actions.receive.title"),
      ),
    });

  const handleDelete = () =>
    setDialog({
      content: (
        <DialogContentText>
          {tInventory("purchaseOrders.actions.delete.confirm")}
        </DialogContentText>
      ),
      onConfirm: async () => {
        try {
          await fetcher(path, { method: "DELETE" });

          enqueueSnackbar(tInventory("purchaseOrders.actions.delete.success"), {
            variant: "success",
          });

          router.replace(
            getHref("/inventory/purchase-orders", {
              ...DEFAULT_PAGINATION_QUERY,
              organization: organizationSlug,
            }),
          );
        } catch (error) {
          enqueueSnackbar(getErrorMessage(error), { variant: "error" });

          void mutate();
        }
      },
      open: true,
      title: withSupplierName(
        tInventory("purchaseOrders.actions.delete.title"),
      ),
    });

  const handleDownloadPdf = async () => {
    try {
      setLoadingPdf(true);

      const url = URL.createObjectURL(
        await fetchFile(`${path}/pdf`, {
          fallbackMessage: tCommon("error.title"),
          locale,
        }),
      );

      saveFile(
        url,
        `${getExportFileName(
          purchaseOrder.supplierName,
          tInventory("purchaseOrders.pdfFileName"),
          toExportDate(purchaseOrder.submittedAt ?? purchaseOrder.createdAt),
        )}.pdf`,
      );
      URL.revokeObjectURL(url);
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    } finally {
      setLoadingPdf(false);
    }
  };

  const items = [
    {
      key: "supplierName",
      label: tInventory("purchaseOrders.supplierName.label"),
      value: purchaseOrder.supplierName || <EmptyCell />,
    },
    {
      key: "status",
      label: tInventory("purchaseOrders.status.label"),
      value: (
        <Chip
          color={PURCHASE_ORDER_STATUS_COLORS[status]}
          label={tInventory(`purchaseOrders.status.options.${status}`)}
          size="small"
        />
      ),
    },
    {
      key: "totalPrice",
      label: tInventory("purchaseOrders.totalPrice.label"),
      value:
        purchaseOrder.totalPrice == null
          ? tInventory("purchaseOrders.totalPrice.unavailable")
          : formatMoney(Number(purchaseOrder.totalPrice), priceCurrency, {
              maximumFractionDigits: 2,
            }),
    },
    {
      key: "submittedAt",
      label: tInventory("purchaseOrders.submittedAt.label"),
      value: purchaseOrder.submittedAt ? (
        format.dateTime(new Date(purchaseOrder.submittedAt), "short")
      ) : (
        <EmptyCell />
      ),
    },
    {
      key: "note",
      label: tInventory("purchaseOrders.note.label"),
      value: purchaseOrder.note || <EmptyCell />,
    },
    {
      key: "createdByName",
      label: tInventory("purchaseOrders.createdByName.label"),
      value:
        purchaseOrder.source === "auto"
          ? tInventory("purchaseOrders.createdByName.auto")
          : (purchaseOrder.createdByName ?? tCommon("deletedAccount")),
    },
    {
      key: "createdByEmail",
      label: tInventory("purchaseOrders.createdByEmail.label"),
      value: purchaseOrder.createdByEmail || <EmptyCell />,
    },
    {
      key: "createdAt",
      label: tInventory("createdAt"),
      value: format.dateTime(new Date(purchaseOrder.createdAt), "short"),
    },
  ];

  const ingredientNameColumn = useMemo<GridColDef>(
    () => ({
      field: "ingredientName",
      headerName: tInventory("ingredients.name.label"),
      valueGetter: (value: PurchaseOrderItem["ingredientName"]) =>
        localize(value, locale),
    }),
    [locale, tInventory],
  );

  const receivedQuantityColumn = useMemo<GridColDef>(
    () => ({
      field: "receivedQuantity",
      headerName: tInventory("purchaseOrders.items.receivedQuantity.label"),
      type: "number",
      valueFormatter: (
        value: string,
        row: PurchaseOrderItem | PurchaseOrderUnorderedItem,
      ) =>
        `${format.number(Number(value))} ${tInventory(`units.${row.unitCode}`)}`,
    }),
    [format, tInventory],
  );

  const columns = useMemo<GridColDef[]>(
    () => [
      ingredientNameColumn,
      {
        field: "quantity",
        headerName: tInventory("purchaseOrders.items.quantity.label"),
        type: "number",
        valueFormatter: (value: string) => format.number(Number(value)),
      },
      {
        field: "packageQuantity",
        headerName: tInventory("purchaseOrders.items.packageQuantity.label"),
        type: "number",
        valueFormatter: (value: string, row: PurchaseOrderItem) =>
          `${format.number(Number(value))} ${tInventory(`units.${row.packageUnitCode}`)}`,
      },
      {
        field: "unitPrice",
        headerName: tInventory("purchaseOrders.items.unitPrice.label"),
        renderCell: renderEmptyableCell,
        type: "number",
        valueFormatter: (value: PurchaseOrderItem["unitPrice"]) =>
          value == null ? "" : formatMoney(Number(value), priceCurrency),
      },
      {
        field: "subtotal",
        headerName: tCommon("subtotal"),
        renderCell: renderEmptyableCell,
        type: "number",
        valueFormatter: (value: number | null) =>
          value == null
            ? ""
            : formatMoney(value, priceCurrency, { maximumFractionDigits: 2 }),
        valueGetter: (_, { quantity, unitPrice }: PurchaseOrderItem) =>
          unitPrice == null ? null : Number(quantity) * Number(unitPrice),
      },
      receivedQuantityColumn,
    ],
    [
      format,
      formatMoney,
      ingredientNameColumn,
      priceCurrency,
      receivedQuantityColumn,
      tCommon,
      tInventory,
    ],
  );

  return (
    <>
      <ActionsStack direction="row">
        {canUpdate && status === "draft" && (
          <Button
            onClick={handleUpdate}
            size="small"
            startIcon={<Edit />}
            variant="outlined"
          >
            {tInventory("purchaseOrders.actions.update.title")}
          </Button>
        )}
        {canUpdate && status === "draft" && (
          <Button
            onClick={() => handleTransition("submit")}
            size="small"
            startIcon={<Send />}
            variant="contained"
          >
            {tInventory("purchaseOrders.actions.submit.title")}
          </Button>
        )}
        {canUpdate && (status === "draft" || status === "submitted") && (
          <Button
            onClick={() => handleTransition("cancel")}
            size="small"
            startIcon={<Block />}
            variant="outlined"
          >
            {tInventory("purchaseOrders.actions.cancel.title")}
          </Button>
        )}
        {canUpdate &&
          (status === "submitted" || status === "partiallyReceived") && (
            <Button
              onClick={handleReceive}
              size="small"
              startIcon={<MoveToInbox />}
              variant="contained"
            >
              {tInventory("purchaseOrders.actions.receive.title")}
            </Button>
          )}
        {canUpdate && status === "partiallyReceived" && (
          <Button
            onClick={() => handleTransition("close")}
            size="small"
            startIcon={<TaskAlt />}
            variant="outlined"
          >
            {tInventory("purchaseOrders.actions.close.title")}
          </Button>
        )}
        {canDelete && status === "draft" && (
          <Button
            color="error"
            onClick={handleDelete}
            size="small"
            startIcon={<Delete />}
            variant="outlined"
          >
            {tInventory("purchaseOrders.actions.delete.title")}
          </Button>
        )}
        <Button
          loading={loadingPdf}
          loadingPosition="start"
          onClick={handleDownloadPdf}
          size="small"
          startIcon={<PictureAsPdf />}
          variant="outlined"
        >
          {tInventory("purchaseOrders.actions.downloadPdf.title")}
        </Button>
      </ActionsStack>
      <DetailsCard items={items} />
      <DataGrid
        {...DATA_GRID_PROPS}
        columns={columns}
        disableColumnFilter
        disableColumnMenu
        disableColumnSorting
        rows={purchaseOrder.items}
      />
      {purchaseOrder.unorderedItems.length > 0 && (
        <>
          <Typography variant="h6">
            {tInventory("purchaseOrders.unorderedItems.label")}
          </Typography>
          <DataGrid
            {...DATA_GRID_PROPS}
            columns={[ingredientNameColumn, receivedQuantityColumn]}
            disableColumnFilter
            disableColumnMenu
            disableColumnSorting
            getRowId={({ ingredientId }) => ingredientId}
            rows={purchaseOrder.unorderedItems}
          />
        </>
      )}
    </>
  );
};

export default PurchaseOrderDetail;
