"use client";

import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useMemo, useState } from "react";
import useSWR from "swr";

import { MODE_COLORS } from "@/constants/orderMode";
import { STATUS_COLORS, STATUS_TEXT_COLORS } from "@/constants/orders";

import { useCustomerMilestones } from "@/hooks/useCustomerMilestones";
import { useFormatMoney } from "@/hooks/useFormatMoney";
import {
  canCancelInvoicePrint,
  canIssueInvoice,
  canPrintInvoice,
  canResetInvoicePrint,
  canResolveInvoicePrint,
  canVoidInvoice,
  useOrderActions,
  usePrintDetailBlocker,
  usePrintInvoiceBlocker,
} from "@/hooks/useOrderActions";
import { useOrderItemChoiceLines } from "@/hooks/useOrderItemChoiceLines";
import { useOrderModeLabel } from "@/hooks/useOrderModeLabel";
import { useSocketConnection } from "@/hooks/useSocketConnection";

import { menuSocket } from "@/app/socket";

import { EmojiEvents, Payments, Person, Schedule } from "@mui/icons-material";
import {
  Button,
  Chip,
  DialogContentText,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import CashReceivedText from "@/app/[locale]/(app)/(dashboard)/orders/CashReceivedText";
import DeliveryPlatformChip from "@/app/[locale]/(app)/(dashboard)/orders/DeliveryPlatformChip";
import OrderWaitChip from "@/app/[locale]/(app)/(dashboard)/orders/OrderWaitChip";
import ServiceCalls from "@/app/[locale]/(app)/(dashboard)/orders/(tabs)/board/ServiceCalls";
import ChoiceLines from "@/components/ChoiceLines";
import MoreActionsMenu, { type MoreAction } from "@/components/MoreActionsMenu";
import PrintJobChip from "@/components/PrintJobChip";
import SelectAllTransferList, {
  type SelectAllTransferListAction,
} from "@/components/SelectAllTransferList";
import SpecialHoursAffectedAlert from "@/components/SpecialHoursAffectedAlert";

import { useDialogStore } from "@/providers/dialog-store-provider";

import { orderFlowStatusValues } from "@/types/api";
import type {
  AdminOrderBoardColumn,
  AdminOrderResponse,
  OrderStatus,
} from "@/types/orders";
import type { Organization } from "@/types/organizations";

import { fetcher } from "@/utils/fetcher";
import { isCashDue } from "@/utils/orderPayments";

const POLL_INTERVAL_MS = 15_000;

const StyledStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  justifyContent: "space-between",
  alignItems: "center",
  gap: theme.spacing(0.5, 1),
}));

const MetaStack = styled(Stack)(({ theme }) => ({
  columnGap: theme.spacing(1.5),
  flexWrap: "wrap",
}));

const MetaItemStack = styled(Stack)(({ theme }) => ({
  ...theme.typography.caption,
  alignItems: "center",
  gap: theme.spacing(0.5),
}));

const DetailsTypography = styled(Typography)({
  overflowWrap: "anywhere",
});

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

interface OrdersBoardProps {
  canCreateRefund: boolean;
  canVoidInvoices: boolean;
  columns: AdminOrderBoardColumn[];
  organization: Organization;
}

const OrdersBoard = ({
  canCreateRefund,
  canVoidInvoices,
  columns: initialColumns,
  organization: { slug: organizationSlug },
}: OrdersBoardProps) => {
  const { setDialog } = useDialogStore((state) => state);

  const [advancingOrderId, setAdvancingOrderId] = useState<string | null>(null);

  const format = useFormatter();
  const formatMoney = useFormatMoney();

  const tCommon = useTranslations("common");
  const getOrderItemChoiceLines = useOrderItemChoiceLines({ compact: true });
  const getOrderModeLabel = useOrderModeLabel();

  const tOrders = useTranslations("orders");

  const { getMilestoneLabel, notifyMilestones } = useCustomerMilestones();

  const { isConnected } = useSocketConnection(menuSocket);

  const { data: boardColumns = initialColumns, mutate } = useSWR<
    AdminOrderBoardColumn[]
  >(`/api/organizations/${organizationSlug}/orders/board/admin`, {
    fallbackData: initialColumns,
    refreshInterval: isConnected ? 0 : POLL_INTERVAL_MS,
  });

  const {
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
  } = useOrderActions(organizationSlug, mutate);

  const { blockedBy: printInvoiceBlockedBy, tooltip: printInvoiceTooltip } =
    usePrintInvoiceBlocker(organizationSlug);

  const printDetailBlockedReason = usePrintDetailBlocker(organizationSlug);

  const columns = useMemo(() => {
    const printInvoiceAction = (order: AdminOrderResponse): MoreAction => ({
      disabledReason: printInvoiceBlockedBy(order)
        ? printInvoiceTooltip(order)
        : undefined,
      label: tOrders(
        order.invoice?.printedAt
          ? "actions.printInvoice.reprintLabel"
          : "actions.printInvoice.title",
      ),
      loading: pendingInvoicePrintOrderIds.has(order.id),
      onClick: () => handleConfirmPrintInvoice(order),
    });

    // 收款要先確認收到現金，其他步驟直接換，按錯可以退回
    const handleAdvance = async (
      order: AdminOrderResponse,
      transition: AdminOrderResponse["availableTransitions"][number],
    ) => {
      if (order.orderStatus === "OrderPaymentDue")
        return handleConfirmStatusAction(order, transition);

      setAdvancingOrderId(order.id);
      await handleStatusAction(order, transition.toStatus);
      setAdvancingOrderId(null);
    };

    return orderFlowStatusValues.map((status) => ({
      color: STATUS_COLORS[status],
      emptyLabel: tOrders("board.empty"),
      items: (
        boardColumns.find(({ orderStatus }) => orderStatus === status)
          ?.orders || []
      ).map((order) => {
        const modeLabel = getOrderModeLabel(order.mode, order.tableNumber);
        const cancelTransition = order.availableTransitions.find(
          ({ direction }) => direction === "cancel",
        );
        const advanceTransition = order.availableTransitions.find(
          ({ direction }) => direction === "advance",
        );
        const actions: MoreAction[] = [
          {
            label: tOrders("actions.viewOrder.title"),
            onClick: () => handleViewOrder(order),
          },
          canIssueInvoice(order) && {
            label: tOrders("actions.issueInvoice.title"),
            onClick: () => handleConfirmIssueInvoice(order),
          },
          canPrintInvoice(order) &&
            !order.invoice?.printedAt &&
            printInvoiceAction(order),
          canResolveInvoicePrint(order) && {
            label: tOrders("actions.resolveInvoicePrint.title"),
            onClick: () => handleResolveInvoicePrint(order),
          },
        ].filter((action) => !!action);
        const moreActions: MoreAction[] = [
          {
            label: tOrders("actions.updateCustomer.title"),
            onClick: () => handleUpdateCustomer(order),
          },
          canPrintInvoice(order) &&
            !!order.invoice?.printedAt &&
            printInvoiceAction(order),
          order.detailPrintable && {
            disabledReason: printDetailBlockedReason ?? undefined,
            label: tOrders("actions.printDetail.title"),
            loading: pendingDetailPrintOrderIds.has(order.id),
            onClick: () => void handlePrintDetail(order),
          },
          canCancelInvoicePrint(order) && {
            label: tOrders("actions.cancelInvoicePrint.title"),
            loading: pendingInvoicePrintOrderIds.has(order.id),
            onClick: () => void handleCancelInvoicePrint(order),
          },
          canResetInvoicePrint(order) && {
            label: tOrders("actions.resetInvoicePrint.title"),
            onClick: () => handleConfirmResetInvoicePrint(order),
          },
          canVoidInvoices &&
            canVoidInvoice(order) && {
              label: tOrders("actions.voidInvoice.title"),
              onClick: () => handleConfirmVoidInvoice(order),
            },
          canCreateRefund &&
            order.refundable && {
              label: tOrders("actions.refund.title"),
              onClick: () => handleRefund(order),
            },
          cancelTransition && {
            color: "error" as const,
            label: tOrders("actions.updateStatus.title.cancel"),
            onClick: () => handleConfirmStatusAction(order, cancelTransition),
          },
        ].filter((action) => !!action);

        return {
          ...order,
          primary: (
            <StyledStack direction="row">
              <Typography variant="h5">{order.orderNumber}</Typography>
              <Chip
                color={MODE_COLORS[order.mode]}
                label={modeLabel}
                size="small"
                variant="outlined"
              />
              <DeliveryPlatformChip
                paymentMethod={order.paymentMethod}
                size="small"
              />
              {(status === "OrderPaymentDue" ||
                status === "OrderProcessing") && (
                <OrderWaitChip order={order} size="small" />
              )}
              {order.isTrial && (
                <Chip color="warning" label={tOrders("trial")} size="small" />
              )}
              {order.invoice?.printJob && (
                <PrintJobChip printJob={order.invoice.printJob} />
              )}
              {order.customerMilestones?.map((milestone) => (
                <Chip
                  color="primary"
                  icon={<EmojiEvents />}
                  key={milestone.scope}
                  label={getMilestoneLabel(milestone)}
                  size="small"
                />
              ))}
            </StyledStack>
          ),
          secondary: (
            <Stack>
              {order.items.map((item) => (
                <Stack key={item.id}>
                  <DetailsTypography variant="body2">
                    {item.menuItemName} {tCommon("multiply")}{" "}
                    {item.orderQuantity}
                  </DetailsTypography>
                  <DetailsTypography variant="caption">
                    <ChoiceLines lines={getOrderItemChoiceLines(item)} />
                  </DetailsTypography>
                </Stack>
              ))}
              <MetaStack direction="row">
                <MetaItemStack direction="row">
                  <Person fontSize="inherit" />
                  <DetailsTypography variant="caption">
                    {order.customer.name}
                  </DetailsTypography>
                </MetaItemStack>
              </MetaStack>
              {isCashDue(order) && (
                <MetaStack direction="row">
                  <MetaItemStack direction="row">
                    <Payments fontSize="inherit" />
                    <Typography variant="caption">
                      {tOrders("board.cashDue", {
                        amount: formatMoney(
                          Number(order.total),
                          order.items[0]?.priceCurrency,
                        ),
                      })}
                    </Typography>
                  </MetaItemStack>
                </MetaStack>
              )}
              {order.pickupTime && (
                <MetaStack direction="row">
                  <MetaItemStack direction="row">
                    <Schedule fontSize="inherit" />
                    <Typography variant="caption">
                      {format.dateTime(new Date(order.pickupTime), "compact")}
                    </Typography>
                  </MetaItemStack>
                </MetaStack>
              )}
            </Stack>
          ),
          actions: (
            <>
              {advanceTransition && status !== "OrderDelivered" && (
                <Tooltip
                  describeChild
                  title={tOrders("board.advance.hint", {
                    status: tOrders(`status.${advanceTransition.toStatus}`),
                  })}
                >
                  <Button
                    loading={advancingOrderId === order.id}
                    onClick={() => void handleAdvance(order, advanceTransition)}
                    size="small"
                    variant="contained"
                  >
                    {tOrders(`board.advance.${status}`)}
                  </Button>
                </Tooltip>
              )}
              {actions.map(({ disabledReason, label, loading, onClick }) => (
                <Tooltip key={label} title={disabledReason ?? ""}>
                  <span>
                    <Button
                      color="inherit"
                      disabled={!!disabledReason}
                      loading={loading}
                      onClick={onClick}
                      size="small"
                      variant="outlined"
                    >
                      {label}
                    </Button>
                  </span>
                </Tooltip>
              ))}
              <MoreActionsMenu actions={moreActions} />
            </>
          ),
        };
      }),
      size: { xs: 12, md: 13 / 3 },
      title: tOrders(`status.${status}`),
      turnAfter: status === "OrderPickupAvailable",
    }));
  }, [
    advancingOrderId,
    boardColumns,
    canCreateRefund,
    canVoidInvoices,
    format,
    formatMoney,
    getMilestoneLabel,
    getOrderItemChoiceLines,
    getOrderModeLabel,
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
    printDetailBlockedReason,
    printInvoiceBlockedBy,
    printInvoiceTooltip,
    tCommon,
    tOrders,
  ]);

  const orders = useMemo(
    () => boardColumns.flatMap(({ orders }) => orders),
    [boardColumns],
  );

  const getOrderNumbers = (ids: string[]) =>
    ids
      .map((id) => orders.find((order) => order.id === id)?.orderNumber)
      .join(tCommon("delimiter"));

  const handleTransfer = async (ids: string[], toStatus: OrderStatus) => {
    const orderNumbers = getOrderNumbers(ids);

    try {
      const updated = await fetcher<AdminOrderResponse[]>(
        `/api/organizations/${organizationSlug}/orders/transitions/${toStatus}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderIds: ids }),
        },
      );

      enqueueSnackbar(
        tOrders("actions.updateStatus.success", {
          count: ids.length,
          orderNumbers,
          status: tOrders(`status.${toStatus}`),
        }),
        { variant: "success" },
      );
      notifyMilestones(updated);
    } finally {
      mutate();
    }
  };

  const isTransferable = (id: string, toStatus: OrderStatus) =>
    orders
      .find((order) => order.id === id)
      ?.availableTransitions.some(
        (transition) => transition.toStatus === toStatus,
      ) || false;

  const confirmTransfer = (
    ids: string[],
    toStatus: OrderStatus,
    title: React.ReactNode,
  ) =>
    new Promise<boolean>((resolve) => {
      setDialog({
        content: (
          <>
            <DialogContentText>
              {tOrders.rich("actions.updateStatus.confirm.default", {
                bold: (chunks) => <strong>{chunks}</strong>,
                count: ids.length,
                orderNumbers: getOrderNumbers(ids),
                status: tOrders(`status.${toStatus}`),
                statusText: (chunks) => (
                  <StatusText as="strong" status={toStatus}>
                    {chunks}
                  </StatusText>
                ),
              })}
            </DialogContentText>
            <CashReceivedText
              orders={orders.filter(({ id }) => ids.includes(id))}
              toStatus={toStatus}
            />
          </>
        ),
        onCancel: async () => resolve(false),
        onConfirm: async () => {
          await handleTransfer(ids, toStatus);

          resolve(true);
        },
        open: true,
        title,
      });
    });

  const toTransferAction = (
    direction: "advance" | "revert",
    toStatus: OrderStatus,
  ): SelectAllTransferListAction => {
    const key = `actions.updateStatus.title.${direction}` as const;
    const status = tOrders(`status.${toStatus}`);

    return {
      disabled: (ids) => ids.some((id) => !isTransferable(id, toStatus)),
      onTransfer: (ids) =>
        confirmTransfer(
          ids,
          toStatus,
          tOrders.rich(key, {
            status,
            statusText: (chunks) => (
              <StatusText status={toStatus}>{chunks}</StatusText>
            ),
          }),
        ),
      title: tOrders.markup(key, { status, statusText: (chunks) => chunks }),
    };
  };

  const transferActions = orderFlowStatusValues
    .slice(0, -1)
    .map(
      (
        fromStatus,
        index,
      ): [SelectAllTransferListAction, SelectAllTransferListAction] => [
        toTransferAction("advance", orderFlowStatusValues[index + 1]),
        toTransferAction("revert", fromStatus),
      ],
    );

  return (
    <>
      <ServiceCalls organizationSlug={organizationSlug} />
      <SpecialHoursAffectedAlert
        onProcessed={() => mutate()}
        organizationSlug={organizationSlug}
      />
      <SelectAllTransferList
        actionsAlign="start"
        columns={columns}
        transferActions={transferActions}
      />
    </>
  );
};

export default OrdersBoard;
