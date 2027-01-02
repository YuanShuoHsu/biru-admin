"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useCallback, useRef, useState } from "react";
import useSWR from "swr";

import {
  PRINTER_STATUS_REFRESH_MS,
  STATUS_TEXT_COLORS,
} from "@/constants/orders";

import { useCustomerMilestones } from "@/hooks/useCustomerMilestones";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { DialogContentText } from "@mui/material";
import { styled } from "@mui/material/styles";

import type {
  AdminOrderResponse,
  OrderInvoice,
  OrderInvoicePrint,
  OrderStatus,
  OrderTransition,
} from "@/types/orders";
import type { InvoicePrinterStatus } from "@/types/organizations";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";
import { printDocument } from "@/utils/print";

import CashReceivedText from "@/app/[locale]/(app)/(dashboard)/orders/CashReceivedText";
import OrderDetailDialog from "@/app/[locale]/(app)/(dashboard)/orders/OrderDetailDialog";
import RefundOrderDialogContent, {
  REFUND_ORDER_FORM_ID,
} from "@/app/[locale]/(app)/(dashboard)/orders/RefundOrderDialogContent";
import ResolveInvoicePrintDialogContent, {
  RESOLVE_INVOICE_PRINT_FORM_ID,
} from "@/app/[locale]/(app)/(dashboard)/orders/ResolveInvoicePrintDialogContent";
import ResetInvoicePrintDialogContent, {
  RESET_INVOICE_PRINT_FORM_ID,
} from "@/app/[locale]/(app)/(dashboard)/orders/ResetInvoicePrintDialogContent";
import UpdateOrderCustomerDialogContent, {
  UPDATE_ORDER_CUSTOMER_FORM_ID,
} from "@/app/[locale]/(app)/(dashboard)/orders/UpdateOrderCustomerDialogContent";
import VoidInvoiceDialogContent, {
  VOID_INVOICE_FORM_ID,
} from "@/app/[locale]/(app)/(dashboard)/orders/VoidInvoiceDialogContent";

const StatusText = styled("span", {
  shouldForwardProp: (prop) => prop !== "as" && prop !== "status",
})<{ status: OrderStatus }>(({ status, theme }) => {
  const key = STATUS_TEXT_COLORS[status];

  return {
    color:
      key === "text"
        ? theme.vars.palette.text.primary
        : theme.vars.palette[key].main,
  };
});

export const canIssueInvoice = ({
  invoice,
  orderStatus,
  paymentDate,
}: AdminOrderResponse) =>
  !!paymentDate &&
  orderStatus !== "OrderReturned" &&
  invoice?.status === "pending";

export const canPrintInvoice = ({ invoice }: AdminOrderResponse) =>
  invoice?.status === "issued" &&
  !invoice.carrierType &&
  invoice.type !== "donate";

export const canResetInvoicePrint = (order: AdminOrderResponse) =>
  canPrintInvoice(order) && !!order.invoice?.printedAt;

export const canCancelInvoicePrint = (order: AdminOrderResponse) =>
  canPrintInvoice(order) &&
  order.invoice?.printJob?.status === "queued" &&
  !!order.invoice.printJob.errorCode;

export const canResolveInvoicePrint = (order: AdminOrderResponse) =>
  canPrintInvoice(order) && order.invoice?.printJob?.status === "unknown";

const IN_FLIGHT_PRINT_JOB_STATUSES = ["queued", "sent", "unknown"] as const;

// 只有排隊中的工作會被瀏覽器接手；印表機離線時它不該擋住列印
const printInvoiceBlockedBy = (
  { invoice }: AdminOrderResponse,
  printerOffline: boolean,
) =>
  IN_FLIGHT_PRINT_JOB_STATUSES.find(
    (status) =>
      status === invoice?.printJob?.status &&
      !(printerOffline && status === "queued"),
  ) ?? null;

export const useInvoicePrinterStatus = (organizationSlug: string) =>
  useSWR<InvoicePrinterStatus>(
    organizationSlug
      ? `/api/organizations/${organizationSlug}/invoice-printer/status`
      : null,
    { refreshInterval: PRINTER_STATUS_REFRESH_MS },
  ).data;

export const usePrintInvoiceBlocker = (organizationSlug: string) => {
  const tOrders = useTranslations("orders");

  const status = useInvoicePrinterStatus(organizationSlug);
  const printerOffline = !!status?.configured && !status.online;

  const blockedBy = useCallback(
    (order: AdminOrderResponse) => printInvoiceBlockedBy(order, printerOffline),
    [printerOffline],
  );

  const tooltip = useCallback(
    (order: AdminOrderResponse) => {
      const blocked = blockedBy(order);

      if (blocked) return tOrders(`actions.printInvoice.blocked.${blocked}`);

      return tOrders(
        order.invoice?.printedAt
          ? "actions.printInvoice.reprintTitle"
          : "actions.printInvoice.title",
      );
    },
    [blockedBy, tOrders],
  );

  return { blockedBy, tooltip };
};

export const usePrintDetailBlocker = (organizationSlug: string) => {
  const tOrders = useTranslations("orders");

  const status = useInvoicePrinterStatus(organizationSlug);
  if (!status || status.online) return null;

  return tOrders(
    `actions.printDetail.blocked.${status.configured ? "offline" : "notConfigured"}`,
  );
};

export const canVoidInvoice = ({ invoice }: AdminOrderResponse) =>
  invoice?.status === "issued";

const usePendingOrders = (onSettled?: () => Promise<unknown>) => {
  const [pendingOrderIds, setPendingOrderIds] = useState<ReadonlySet<string>>(
    new Set(),
  );

  const pendingOrderIdsRef = useRef(new Set<string>());

  const withPending = useCallback(
    async (order: AdminOrderResponse, request: () => Promise<void>) => {
      const pendingIds = pendingOrderIdsRef.current;
      if (pendingIds.has(order.id)) return;

      pendingIds.add(order.id);
      setPendingOrderIds(new Set(pendingIds));

      try {
        await request();
      } catch (error) {
        enqueueSnackbar(getErrorMessage(error), { variant: "error" });
      } finally {
        try {
          await onSettled?.();
        } finally {
          pendingIds.delete(order.id);
          setPendingOrderIds(new Set(pendingIds));
        }
      }
    },
    [onSettled],
  );

  return { pendingOrderIds, withPending };
};

export const useOrderActions = (
  organizationSlug: string,
  mutate: () => Promise<unknown>,
) => {
  const { setDialog } = useDialogStore((state) => state);

  const {
    pendingOrderIds: pendingInvoicePrintOrderIds,
    withPending: withPendingInvoicePrint,
  } = usePendingOrders(mutate);

  const {
    pendingOrderIds: pendingDetailPrintOrderIds,
    withPending: withPendingDetailPrint,
  } = usePendingOrders();

  const tCommon = useTranslations("common");
  const tOrders = useTranslations("orders");

  const { notifyMilestones } = useCustomerMilestones();

  const handleViewOrder = useCallback(
    (order: AdminOrderResponse) => {
      setDialog({
        content: (
          <OrderDetailDialog
            order={order}
            organizationSlug={organizationSlug}
          />
        ),
        open: true,
        showConfirm: false,
        title: tCommon("titleWithTarget", {
          target: tOrders("attention.orderLabel", {
            orderNumber: order.orderNumber,
          }),
          title: tOrders("actions.viewOrder.title"),
        }),
      });
    },
    [organizationSlug, setDialog, tCommon, tOrders],
  );

  const handleUpdateCustomer = useCallback(
    (order: AdminOrderResponse) => {
      setDialog({
        content: (
          <UpdateOrderCustomerDialogContent
            mutate={mutate}
            order={order}
            organizationSlug={organizationSlug}
          />
        ),
        formId: UPDATE_ORDER_CUSTOMER_FORM_ID,
        open: true,
        title: tCommon("titleWithTarget", {
          target: tOrders("attention.orderLabel", {
            orderNumber: order.orderNumber,
          }),
          title: tOrders("actions.updateCustomer.title"),
        }),
      });
    },
    [mutate, organizationSlug, setDialog, tCommon, tOrders],
  );

  const handleStatusAction = useCallback(
    async (order: AdminOrderResponse, toStatus: OrderStatus) => {
      try {
        const updated = await fetcher<AdminOrderResponse[]>(
          `/api/organizations/${organizationSlug}/orders/transitions/${toStatus}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ orderIds: [order.id] }),
          },
        );

        enqueueSnackbar(
          tOrders("actions.updateStatus.success", {
            count: 1,
            orderNumbers: order.orderNumber,
            status: tOrders(`status.${toStatus}`),
          }),
          { variant: "success" },
        );
        notifyMilestones(updated);
      } catch (error) {
        enqueueSnackbar(getErrorMessage(error), { variant: "error" });
      } finally {
        mutate();
      }
    },
    [mutate, notifyMilestones, organizationSlug, tOrders],
  );

  const handleConfirmStatusAction = useCallback(
    (order: AdminOrderResponse, { direction, toStatus }: OrderTransition) => {
      const status = tOrders(`status.${toStatus}`);

      setDialog({
        content: (
          <>
            <DialogContentText>
              {tOrders.rich(
                direction === "cancel"
                  ? "actions.updateStatus.confirm.cancel"
                  : "actions.updateStatus.confirm.default",
                {
                  bold: (chunks) => <strong>{chunks}</strong>,
                  count: 1,
                  orderNumbers: order.orderNumber,
                  status,
                  statusText: (chunks) => (
                    <StatusText as="strong" status={toStatus}>
                      {chunks}
                    </StatusText>
                  ),
                },
              )}
            </DialogContentText>
            <CashReceivedText orders={[order]} toStatus={toStatus} />
          </>
        ),
        onConfirm: () => handleStatusAction(order, toStatus),
        open: true,
        title: tOrders.rich(`actions.updateStatus.title.${direction}`, {
          status,
          statusText: (chunks) => (
            <StatusText status={toStatus}>{chunks}</StatusText>
          ),
        }),
      });
    },
    [handleStatusAction, setDialog, tOrders],
  );

  const handleRefund = useCallback(
    (order: AdminOrderResponse) => {
      setDialog({
        content: (
          <RefundOrderDialogContent
            mutate={mutate}
            order={order}
            organizationSlug={organizationSlug}
          />
        ),
        formId: REFUND_ORDER_FORM_ID,
        open: true,
        title: tCommon("titleWithTarget", {
          target: tOrders("attention.orderLabel", {
            orderNumber: order.orderNumber,
          }),
          title: tOrders("actions.refund.title"),
        }),
      });
    },
    [mutate, organizationSlug, setDialog, tCommon, tOrders],
  );

  const handleIssueInvoice = useCallback(
    async (order: AdminOrderResponse) => {
      try {
        const issued = await fetcher<OrderInvoice>(
          `/api/organizations/${organizationSlug}/orders/${order.id}/invoice`,
          { method: "POST" },
        );

        enqueueSnackbar(
          tOrders("actions.issueInvoice.success", {
            invoiceNumber: issued.invoiceNumber || "",
            orderNumber: order.orderNumber,
          }),
          { variant: "success" },
        );
      } catch (error) {
        enqueueSnackbar(getErrorMessage(error), { variant: "error" });
      } finally {
        mutate();
      }
    },
    [mutate, organizationSlug, tOrders],
  );

  const handleConfirmIssueInvoice = useCallback(
    (order: AdminOrderResponse) => {
      setDialog({
        content: (
          <DialogContentText>
            {tOrders.rich("actions.issueInvoice.confirm", {
              bold: (chunks) => <strong>{chunks}</strong>,
              orderNumber: order.orderNumber,
            })}
          </DialogContentText>
        ),
        onConfirm: () => handleIssueInvoice(order),
        open: true,
        title: tOrders("actions.issueInvoice.title"),
      });
    },
    [handleIssueInvoice, setDialog, tOrders],
  );

  const handlePrintInvoice = useCallback(
    (order: AdminOrderResponse) =>
      withPendingInvoicePrint(order, async () => {
        const invoiceUrl = `/api/organizations/${organizationSlug}/orders/${order.id}/invoice`;

        const { printHtml, printJob } = await fetcher<OrderInvoicePrint>(
          `${invoiceUrl}/print`,
          { method: "POST" },
        );

        if (!printHtml) {
          enqueueSnackbar(
            tOrders("actions.printInvoice.queued", {
              orderNumber: order.orderNumber,
            }),
            { variant: "success" },
          );

          return;
        }

        await printDocument(printHtml);
        await fetcher(`${invoiceUrl}/print-jobs/${printJob.id}/confirmation`, {
          method: "POST",
        });
      }),
    [organizationSlug, tOrders, withPendingInvoicePrint],
  );

  const handlePrintDetail = useCallback(
    (order: AdminOrderResponse) =>
      withPendingDetailPrint(order, async () => {
        await fetcher(
          `/api/organizations/${organizationSlug}/orders/${order.id}/detail/print`,
          { method: "POST" },
        );

        enqueueSnackbar(
          tOrders("actions.printDetail.success", {
            orderNumber: order.orderNumber,
          }),
          { variant: "success" },
        );
      }),
    [organizationSlug, tOrders, withPendingDetailPrint],
  );

  const handleCancelInvoicePrint = useCallback(
    (order: AdminOrderResponse) => {
      const printJob = order.invoice?.printJob;
      if (!printJob) return;

      return withPendingInvoicePrint(order, async () => {
        await fetcher(
          `/api/organizations/${organizationSlug}/orders/${order.id}/invoice/print-jobs/${printJob.id}/cancellation`,
          { method: "POST" },
        );

        enqueueSnackbar(
          tOrders("actions.cancelInvoicePrint.success", {
            orderNumber: order.orderNumber,
          }),
          { variant: "success" },
        );
      });
    },
    [organizationSlug, tOrders, withPendingInvoicePrint],
  );

  const handleConfirmPrintInvoice = useCallback(
    (order: AdminOrderResponse) => {
      if (!order.invoice?.printedAt) {
        void handlePrintInvoice(order);

        return;
      }

      setDialog({
        content: (
          <DialogContentText>
            {tOrders.rich("actions.printInvoice.reprintConfirm", {
              bold: (chunks) => <strong>{chunks}</strong>,
              orderNumber: order.orderNumber,
            })}
          </DialogContentText>
        ),
        onConfirm: () => handlePrintInvoice(order),
        open: true,
        title: tOrders("actions.printInvoice.reprintTitle"),
      });
    },
    [handlePrintInvoice, setDialog, tOrders],
  );

  const handleConfirmVoidInvoice = useCallback(
    (order: AdminOrderResponse) => {
      setDialog({
        content: (
          <VoidInvoiceDialogContent
            mutate={mutate}
            order={order}
            organizationSlug={organizationSlug}
          />
        ),
        formId: VOID_INVOICE_FORM_ID,
        open: true,
        showConfirm: !order.invoice?.voidBlocker,
        title: tOrders("actions.voidInvoice.title"),
      });
    },
    [mutate, organizationSlug, setDialog, tOrders],
  );

  const handleConfirmResetInvoicePrint = useCallback(
    (order: AdminOrderResponse) => {
      setDialog({
        content: (
          <ResetInvoicePrintDialogContent
            mutate={mutate}
            order={order}
            organizationSlug={organizationSlug}
          />
        ),
        formId: RESET_INVOICE_PRINT_FORM_ID,
        open: true,
        title: tOrders("actions.resetInvoicePrint.title"),
      });
    },
    [mutate, organizationSlug, setDialog, tOrders],
  );

  const handleResolveInvoicePrint = useCallback(
    (order: AdminOrderResponse) => {
      const printJob = order.invoice?.printJob;
      if (!printJob) return;

      setDialog({
        content: (
          <ResolveInvoicePrintDialogContent
            mutate={mutate}
            onBrowserReprint={() => handlePrintInvoice(order)}
            order={order}
            organizationSlug={organizationSlug}
            printJob={printJob}
          />
        ),
        formId: RESOLVE_INVOICE_PRINT_FORM_ID,
        open: true,
        title: tOrders("actions.resolveInvoicePrint.title"),
      });
    },
    [handlePrintInvoice, mutate, organizationSlug, setDialog, tOrders],
  );

  return {
    handleCancelInvoicePrint,
    handleConfirmIssueInvoice,
    handleConfirmPrintInvoice,
    handleConfirmResetInvoicePrint,
    handleConfirmStatusAction,
    handleConfirmVoidInvoice,
    handlePrintDetail,
    handleRefund,
    handleResolveInvoicePrint,
    handleStatusAction,
    handleUpdateCustomer,
    handleViewOrder,
    pendingDetailPrintOrderIds,
    pendingInvoicePrintOrderIds,
  };
};
