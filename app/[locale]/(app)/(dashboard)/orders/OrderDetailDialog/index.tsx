"use client";

import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useState } from "react";
import useSWR from "swr";

import OrderLabels from "./OrderLabels";
import OrderLots from "./OrderLots";
import RetryRefundInvoiceButton from "./RetryRefundInvoiceButton";

import ChoiceLines from "@/components/ChoiceLines";
import ErrorAlert from "@/components/ErrorAlert";
import PrintJobChip from "@/components/PrintJobChip";

import { MODE_COLORS } from "@/constants/orderMode";
import {
  INVOICE_STATUS_COLORS,
  REFUND_INVOICE_ACTION_COLORS,
  REFUND_STATUS_COLORS,
  PRINTER_STATUS_REFRESH_MS,
  STATUS_COLORS,
} from "@/constants/orders";
import { DEFAULT_PAGINATION_QUERY } from "@/constants/pagination";

import { useFormatMoney } from "@/hooks/useFormatMoney";
import { useOrderItemChoiceLines } from "@/hooks/useOrderItemChoiceLines";
import { useOrderItemName } from "@/hooks/useOrderItemName";
import { useSession } from "@/hooks/useSession";

import { Button, Chip, Divider, Link, Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type {
  OrderInvoiceVerification,
  OrderLabels as OrderLabelsResponse,
  OrderPaymentNotification,
  OrderRefund,
  OrderResponse,
  OrderVoidedInvoice,
} from "@/types/orders";

import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";
import { getHref } from "@/utils/href";

const InfoRowStack = styled(Stack)(({ theme }) => ({
  justifyContent: "space-between",
  alignItems: "baseline",
  gap: theme.spacing(2),
}));

const LabelTypography = styled(Typography)({
  flexShrink: 0,
});

const ValueTypography = styled(Typography)({
  overflowWrap: "anywhere",
  textAlign: "end",
  whiteSpace: "pre-wrap",
});

const SectionStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1),
}));

const BoldTypography = styled(Typography)({
  fontWeight: "bold",
});

const DetailStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
}));

const VerifyButton = styled(Button)({
  alignSelf: "flex-start",
});

const EntryStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(0.5),
}));

const EntryRowStack = styled(Stack)(({ theme }) => ({
  justifyContent: "space-between",
  alignItems: "baseline",
  gap: theme.spacing(2),
}));

const ChipStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  gap: theme.spacing(0.5),
}));

const AmountTypography = styled(Typography)({
  flexShrink: 0,
});

const NotificationStack = styled(Stack)(({ theme }) => ({
  alignItems: "flex-end",
  gap: theme.spacing(0.5),
}));

const TotalStack = styled(Stack)({
  alignItems: "center",
  justifyContent: "space-between",
});

const InfoRow = ({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) => (
  <InfoRowStack direction="row">
    <LabelTypography color="textSecondary" variant="body2">
      {label}
    </LabelTypography>
    {typeof value === "string" ? (
      <ValueTypography variant="body2">{value}</ValueTypography>
    ) : (
      value
    )}
  </InfoRowStack>
);

const Section = ({
  children,
  title,
}: {
  children: React.ReactNode;
  title: string;
}) => (
  <SectionStack>
    <BoldTypography color="textSecondary" variant="subtitle2">
      {title}
    </BoldTypography>
    {children}
  </SectionStack>
);

interface OrderDetailDialogProps {
  order: OrderResponse;
  organizationSlug: string;
}

const OrderDetailDialog = ({
  order,
  organizationSlug,
}: OrderDetailDialogProps) => {
  const format = useFormatter();

  const { closeDialog } = useDialogStore((state) => state);

  const formatMoney = useFormatMoney();

  const getOrderItemChoiceLines = useOrderItemChoiceLines();
  const getOrderItemName = useOrderItemName();

  const isPlatformAdmin = useSession()?.user.role === "admin";

  const tCommon = useTranslations("common");
  const tInventory = useTranslations("inventory");
  const tOrder = useTranslations("order");
  const tOrders = useTranslations("orders");

  const {
    data: refunds,
    error: refundsError,
    mutate: mutateRefunds,
  } = useSWR<OrderRefund[]>(
    `/api/organizations/${organizationSlug}/orders/${order.id}/refunds`,
    fetcher,
  );

  const {
    data: voidedInvoices,
    error: voidedInvoicesError,
    mutate: mutateVoidedInvoices,
  } = useSWR<OrderVoidedInvoice[]>(
    `/api/organizations/${organizationSlug}/orders/${order.id}/invoice/voided`,
    fetcher,
  );

  const {
    data: notifications,
    error: notificationsError,
    mutate: mutateNotifications,
  } = useSWR<OrderPaymentNotification[]>(
    `/api/organizations/${organizationSlug}/orders/${order.id}/payment-notifications`,
    fetcher,
  );

  const labelsUrl = `/api/organizations/${organizationSlug}/orders/${order.id}/labels`;
  const {
    data: orderLabels,
    error: orderLabelsError,
    mutate: mutateOrderLabels,
  } = useSWR<OrderLabelsResponse>(labelsUrl, {
    refreshInterval: PRINTER_STATUS_REFRESH_MS,
  });

  const [verification, setVerification] =
    useState<OrderInvoiceVerification | null>(null);
  const [verifying, setVerifying] = useState(false);

  const handleVerifyInvoice = async () => {
    setVerifying(true);

    try {
      setVerification(
        await fetcher<OrderInvoiceVerification>(
          `/api/organizations/${organizationSlug}/orders/${order.id}/invoice/verification`,
        ),
      );
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    } finally {
      setVerifying(false);
    }
  };

  const currency = order.items[0]?.priceCurrency || "";
  const discount = Number(order.discount || 0);
  const totalAmount = Number(order.total);

  const orderItemNames = new Map(
    order.items.map((item) => [item.id, getOrderItemName(item)]),
  );

  return (
    <DetailStack divider={<Divider />}>
      <Section title={tOrders("detail.customer.title")}>
        <InfoRow
          label={tOrders("detail.customer.name")}
          value={order.customer.name}
        />
        {order.customer.telephone && (
          <InfoRow
            label={tOrders("detail.customer.telephone")}
            value={order.customer.telephone}
          />
        )}
        {order.customer.email && (
          <InfoRow
            label={tOrders("detail.customer.email")}
            value={order.customer.email}
          />
        )}
        {order.customer.remark && (
          <InfoRow
            label={tOrders("detail.customer.remark")}
            value={order.customer.remark}
          />
        )}
      </Section>
      <Section title={tOrders("detail.transaction.title")}>
        <InfoRow label={tOrders("orderNumber")} value={order.orderNumber} />
        {order.confirmationNumber && (
          <InfoRow
            label={tOrders("confirmationNumber")}
            value={order.confirmationNumber}
          />
        )}
        <InfoRow
          label={tOrders("mode")}
          value={
            order.prepaidPlanId && order.paymentDate && isPlatformAdmin ? (
              <Link
                href={getHref("/prepaid/purchases", {
                  ...DEFAULT_PAGINATION_QUERY,
                  filterField: "confirmationNumber",
                  filterOperator: "equals",
                  filterValue: order.confirmationNumber,
                })}
                onClick={closeDialog}
                underline="hover"
              >
                {tOrders("detail.prepaidPurchase.manage")}
              </Link>
            ) : order.prepaidPlanId ? (
              tOrders("detail.prepaidPurchase.label")
            ) : (
              <ChipStack direction="row">
                <Chip
                  color={MODE_COLORS[order.mode]}
                  label={tOrder(`mode.${order.mode}.label`)}
                  size="small"
                  variant="outlined"
                />
                {order.isTrial && (
                  <Chip color="warning" label={tOrders("trial")} size="small" />
                )}
              </ChipStack>
            )
          }
        />
        {!!order.tableNumber && (
          <InfoRow
            label={tOrders("tableNumber")}
            value={String(order.tableNumber)}
          />
        )}
        {!!order.partySize && (
          <InfoRow
            label={tOrders("partySize")}
            value={tOrder("mode.dineIn.partySize.select.value", {
              count: order.partySize,
            })}
          />
        )}
        {order.pickupTime && (
          <InfoRow
            label={tOrders("pickupTime")}
            value={format.dateTime(new Date(order.pickupTime), "short")}
          />
        )}
        <InfoRow
          label={tOrders("paymentMethod")}
          value={tOrder(`checkout.payment.${order.paymentMethod}`)}
        />
        <InfoRow
          label={tOrders("orderStatus")}
          value={
            <Chip
              color={STATUS_COLORS[order.orderStatus]}
              label={tOrders(`status.${order.orderStatus}`)}
              size="small"
              variant="outlined"
            />
          }
        />
        {order.paymentDate && (
          <InfoRow
            label={tOrders("paymentDate")}
            value={format.dateTime(new Date(order.paymentDate), "short")}
          />
        )}
        <InfoRow
          label={tOrders("createdAt")}
          value={format.dateTime(new Date(order.createdAt), "short")}
        />
      </Section>
      <Section title={tOrders("detail.items.title")}>
        {order.items.map((item) => {
          const choiceLines = getOrderItemChoiceLines(item);

          return (
            <EntryRowStack direction="row" key={item.id}>
              <Stack>
                <Typography variant="body2">
                  {item.menuItemName} {tCommon("multiply")} {item.orderQuantity}
                </Typography>
                {choiceLines.length > 0 && (
                  <Typography color="textSecondary" variant="caption">
                    <ChoiceLines lines={choiceLines} />
                  </Typography>
                )}
                {item.prepaidUnitPrice && (
                  <Typography color="textSecondary" variant="caption">
                    {tOrders("detail.items.prepaidUsed", {
                      count: item.orderQuantity,
                    })}
                  </Typography>
                )}
                {item.staffBenefit && item.staffBenefitUnitPrice && (
                  <Typography color="textSecondary" variant="caption">
                    {tOrders(`detail.items.staffBenefit.${item.staffBenefit}`, {
                      amount: formatMoney(
                        Number(item.staffBenefitUnitPrice) * item.orderQuantity,
                        item.priceCurrency,
                      ),
                    })}
                  </Typography>
                )}
                {item.promotions?.map(
                  ({ discount, menuItemId, promotionId, promotionName }) => (
                    <Typography
                      color="textSecondary"
                      key={`${promotionId}-${menuItemId}`}
                      variant="caption"
                    >
                      {tOrders("detail.items.promotion", {
                        amount: formatMoney(
                          Number(discount),
                          item.priceCurrency,
                        ),
                        name: promotionName,
                      })}
                    </Typography>
                  ),
                )}
                {item.participantNickname && (
                  <Typography color="textSecondary" variant="caption">
                    {tOrders("detail.items.participant", {
                      nickname: item.participantNickname,
                    })}
                  </Typography>
                )}
              </Stack>
              <AmountTypography variant="body2">
                {formatMoney(
                  Number(item.unitPrice) * item.orderQuantity,
                  item.priceCurrency,
                )}
              </AmountTypography>
            </EntryRowStack>
          );
        })}
        {discount > 0 && (
          <EntryRowStack direction="row">
            <Typography variant="body2">
              {tOrders("detail.discount")}
              {order.discountCode
                ? `${tCommon("parenthesisOpen")}${order.discountCode}${tCommon("parenthesisClose")}`
                : ""}
            </Typography>
            <AmountTypography color="textSecondary" variant="body2">
              -{formatMoney(discount, currency)}
            </AmountTypography>
          </EntryRowStack>
        )}
        <Divider />
        <TotalStack direction="row">
          <BoldTypography variant="subtitle1">
            {tOrders("detail.total")}
          </BoldTypography>
          <BoldTypography color="primary" variant="h6">
            {formatMoney(totalAmount, currency)}
          </BoldTypography>
        </TotalStack>
      </Section>
      {(orderLabelsError ||
        (orderLabels?.configured && !!orderLabels.labels.length)) && (
        <Section title={tOrders("detail.labels.title")}>
          {!orderLabels && orderLabelsError && (
            <ErrorAlert onRetry={() => mutateOrderLabels()} />
          )}
          {orderLabels && (
            <OrderLabels
              labelsUrl={labelsUrl}
              mutate={mutateOrderLabels}
              orderLabels={orderLabels}
            />
          )}
        </Section>
      )}
      {order.invoice && (
        <Section title={tOrders("detail.invoice.title")}>
          <InfoRow
            label={tOrders("detail.invoice.status")}
            value={
              <Chip
                color={INVOICE_STATUS_COLORS[order.invoice.status]}
                label={tOrders(`invoiceStatusValue.${order.invoice.status}`)}
                size="small"
                variant="outlined"
              />
            }
          />
          {order.invoice.invoiceNumber && (
            <InfoRow
              label={tOrders("detail.invoice.invoiceNumber")}
              value={order.invoice.invoiceNumber}
            />
          )}
          {order.invoice.invoiceDate && (
            <InfoRow
              label={tOrders("detail.invoice.invoiceDate")}
              value={format.dateTime(
                new Date(order.invoice.invoiceDate),
                "short",
              )}
            />
          )}
          {order.invoice.printJob && (
            <InfoRow
              label={tOrders("detail.invoice.printJob")}
              value={<PrintJobChip printJob={order.invoice.printJob} />}
            />
          )}
          {order.invoice.printedAt && (
            <InfoRow
              label={tOrders("detail.invoice.printedAt")}
              value={format.dateTime(
                new Date(order.invoice.printedAt),
                "short",
              )}
            />
          )}
          <InfoRow
            label={tOrders("invoiceType")}
            value={tOrder(`checkout.invoice.${order.invoice.type}`)}
          />
          {order.invoice.carrierType && (
            <InfoRow
              label={tOrder("checkout.invoice.carrierType.label")}
              value={tOrder(`checkout.invoice.${order.invoice.carrierType}`)}
            />
          )}
          {order.invoice.carrierNum && (
            <InfoRow
              label={tOrder("checkout.invoice.carrierNum")}
              value={order.invoice.carrierNum}
            />
          )}
          {order.invoice.customerIdentifier && (
            <InfoRow
              label={tOrder("checkout.invoice.customerIdentifier")}
              value={order.invoice.customerIdentifier}
            />
          )}
          {order.invoice.customerName && (
            <InfoRow
              label={tOrder("checkout.invoice.customerName")}
              value={order.invoice.customerName}
            />
          )}
          {order.invoice.customerAddr && (
            <InfoRow
              label={tOrder("checkout.invoice.customerAddr")}
              value={order.invoice.customerAddr}
            />
          )}
          {order.invoice.donateCode && (
            <InfoRow
              label={tOrder("checkout.invoice.donateCode.label")}
              value={order.invoice.donateCode}
            />
          )}
          {!!order.invoice.invoiceNumber && (
            <VerifyButton
              loading={verifying}
              onClick={handleVerifyInvoice}
              size="small"
              variant="outlined"
            >
              {tOrders("detail.invoice.verification.label")}
            </VerifyButton>
          )}
          {!!verification && (
            <EntryStack>
              <ChipStack direction="row">
                <Chip
                  color={verification.matchesLocal ? "success" : "error"}
                  label={tOrders(
                    verification.matchesLocal
                      ? "detail.invoice.verification.matched"
                      : "detail.invoice.verification.mismatched",
                  )}
                  size="small"
                  variant="outlined"
                />
                {verification.invalidated && (
                  <Chip
                    label={tOrders("detail.invoice.verification.invalidated")}
                    size="small"
                    variant="outlined"
                  />
                )}
                <Chip
                  color={verification.uploaded ? "success" : "default"}
                  label={tOrders(
                    verification.uploaded
                      ? "detail.invoice.verification.uploaded"
                      : "detail.invoice.verification.notUploaded",
                  )}
                  size="small"
                  variant="outlined"
                />
              </ChipStack>
              {!verification.matchesLocal && (
                <>
                  <InfoRow
                    label={tOrders("detail.invoice.verification.invoiceNumber")}
                    value={verification.invoiceNumber}
                  />
                  <InfoRow
                    label={tOrders("detail.invoice.verification.invoiceDate")}
                    value={format.dateTime(
                      new Date(verification.invoiceDate),
                      "short",
                    )}
                  />
                  <InfoRow
                    label={tOrders("detail.invoice.verification.salesAmount")}
                    value={formatMoney(
                      Number(verification.salesAmount),
                      currency,
                    )}
                  />
                </>
              )}
            </EntryStack>
          )}
        </Section>
      )}
      {(voidedInvoicesError || !!voidedInvoices?.length) && (
        <Section title={tOrders("detail.voidedInvoices.title")}>
          {voidedInvoicesError && (
            <ErrorAlert onRetry={() => mutateVoidedInvoices()} />
          )}
          {voidedInvoices?.map((voidedInvoice) => (
            <EntryStack key={voidedInvoice.id}>
              {voidedInvoice.invoiceNumber && (
                <InfoRow
                  label={tOrders("detail.invoice.invoiceNumber")}
                  value={voidedInvoice.invoiceNumber}
                />
              )}
              {voidedInvoice.invoiceDate && (
                <InfoRow
                  label={tOrders("detail.invoice.invoiceDate")}
                  value={format.dateTime(
                    new Date(voidedInvoice.invoiceDate),
                    "short",
                  )}
                />
              )}
              {voidedInvoice.voidedAt && (
                <InfoRow
                  label={tOrders("detail.voidedInvoices.voidedAt")}
                  value={format.dateTime(
                    new Date(voidedInvoice.voidedAt),
                    "short",
                  )}
                />
              )}
              {voidedInvoice.consentedAt && (
                <InfoRow
                  label={tOrders("detail.voidedInvoices.consentedAt")}
                  value={format.dateTime(
                    new Date(voidedInvoice.consentedAt),
                    "short",
                  )}
                />
              )}
              {(!!voidedInvoice.operatorName ||
                voidedInvoice.operatorDeleted) && (
                <InfoRow
                  label={tOrders("detail.voidedInvoices.operator")}
                  value={
                    voidedInvoice.operatorName ?? tCommon("deletedAccount")
                  }
                />
              )}
              {!!voidedInvoice.operatorEmail && (
                <InfoRow
                  label={tOrders("detail.voidedInvoices.operatorEmail")}
                  value={voidedInvoice.operatorEmail}
                />
              )}
              {!!voidedInvoice.reason && (
                <InfoRow
                  label={tOrders("detail.voidedInvoices.reason")}
                  value={voidedInvoice.reason}
                />
              )}
            </EntryStack>
          ))}
        </Section>
      )}
      {(refundsError || !!refunds?.length) && (
        <Section title={tOrders("detail.refunds.title")}>
          {refundsError && <ErrorAlert onRetry={() => mutateRefunds()} />}
          {refunds?.map((refund) => (
            <EntryStack key={refund.id}>
              <EntryRowStack direction="row">
                <Typography variant="body2">
                  {tOrders(`detail.refunds.scope.${refund.scope}`)}
                  {tCommon("parenthesisOpen")}
                  {tOrders(`detail.refunds.channel.${refund.channel}`)}
                  {tCommon("parenthesisClose")}
                </Typography>
                <AmountTypography color="textSecondary" variant="body2">
                  -{formatMoney(Number(refund.amount), currency)}
                </AmountTypography>
              </EntryRowStack>
              <InfoRow
                label={format.dateTime(new Date(refund.createdAt), "short")}
                value={
                  <ChipStack direction="row">
                    <Chip
                      color={REFUND_STATUS_COLORS[refund.status]}
                      label={tOrders(`detail.refunds.status.${refund.status}`)}
                      size="small"
                      variant="outlined"
                    />
                    <Chip
                      color={
                        REFUND_INVOICE_ACTION_COLORS[
                          refund.invoiceAction ?? "pending"
                        ]
                      }
                      label={tOrders(
                        `detail.refunds.invoiceAction.${refund.invoiceAction ?? "pending"}`,
                      )}
                      size="small"
                      variant="outlined"
                    />
                  </ChipStack>
                }
              />
              {!!refund.items?.length && (
                <InfoRow
                  label={tOrders("detail.refunds.items")}
                  value={refund.items
                    .map(
                      ({ menuItemName, orderItemId, quantity }) =>
                        `${orderItemNames.get(orderItemId) ?? menuItemName} ${tCommon("multiply")} ${quantity}`,
                    )
                    .join(tCommon("delimiter"))}
                />
              )}
              {(!!refund.operatorName || refund.operatorDeleted) && (
                <InfoRow
                  label={tOrders("detail.refunds.operator")}
                  value={refund.operatorName ?? tCommon("deletedAccount")}
                />
              )}
              {!!refund.operatorEmail && (
                <InfoRow
                  label={tOrders("detail.refunds.operatorEmail")}
                  value={refund.operatorEmail}
                />
              )}
              {!!refund.reasonCode && (
                <InfoRow
                  label={tOrders("detail.refunds.reason")}
                  value={tOrders(
                    `detail.refunds.reasonCode.${refund.reasonCode}`,
                  )}
                />
              )}
              {!!refund.reason && (
                <InfoRow
                  label={tOrders("detail.refunds.note")}
                  value={refund.reason}
                />
              )}
              {!!refund.invoiceConsentedAt && (
                <InfoRow
                  label={tOrders("detail.refunds.invoiceConsentedAt")}
                  value={format.dateTime(
                    new Date(refund.invoiceConsentedAt),
                    "short",
                  )}
                />
              )}
              {!!refund.allowanceNo && (
                <InfoRow
                  label={tOrders("detail.refunds.allowanceNo")}
                  value={refund.allowanceNo}
                />
              )}
              {!!refund.invoiceError && (
                <InfoRow
                  label={tOrders("detail.refunds.invoiceError")}
                  value={refund.invoiceError}
                />
              )}
              {!!refund.invoiceRetryAt && (
                <InfoRow
                  label={tOrders("detail.refunds.invoiceRetryAt")}
                  value={format.dateTime(
                    new Date(refund.invoiceRetryAt),
                    "short",
                  )}
                />
              )}
              {!!refund.invoiceError && !refund.invoiceRetryAt && (
                <RetryRefundInvoiceButton
                  mutate={mutateRefunds}
                  orderId={order.id}
                  organizationSlug={organizationSlug}
                  refundId={refund.id}
                />
              )}
            </EntryStack>
          ))}
        </Section>
      )}
      {(notificationsError || !!notifications?.length) && (
        <Section title={tOrders("detail.notifications.title")}>
          {notificationsError && (
            <ErrorAlert onRetry={() => mutateNotifications()} />
          )}
          {notifications?.map((notification) => (
            <InfoRow
              key={notification.id}
              label={format.dateTime(new Date(notification.createdAt), "short")}
              value={
                <NotificationStack>
                  <Typography variant="body2">
                    {tOrders(
                      `detail.notifications.endpoint.${notification.endpoint}`,
                    )}
                  </Typography>
                  <Chip
                    color={
                      !notification.macValid
                        ? "error"
                        : notification.handled
                          ? "success"
                          : "default"
                    }
                    label={tOrders(
                      !notification.macValid
                        ? "detail.notifications.failed"
                        : notification.handled
                          ? "detail.notifications.handled"
                          : "detail.notifications.unhandled",
                    )}
                    size="small"
                    variant="outlined"
                  />
                  {!!notification.error && (
                    <Typography color="error" variant="caption">
                      {notification.error}
                    </Typography>
                  )}
                  {!!notification.refundStatus && (
                    <Chip
                      color={
                        notification.refundStatus === "refunded"
                          ? "success"
                          : "warning"
                      }
                      label={tOrders(
                        `detail.notifications.refundStatus.${notification.refundStatus}`,
                      )}
                      size="small"
                      variant="outlined"
                    />
                  )}
                  {!!notification.refundedAt && (
                    <Typography color="textSecondary" variant="caption">
                      {format.dateTime(
                        new Date(notification.refundedAt),
                        "short",
                      )}
                    </Typography>
                  )}
                  {!!notification.refundOperatorEmail && (
                    <Typography color="textSecondary" variant="caption">
                      {tOrders("detail.notifications.refundOperator", {
                        email: notification.refundOperatorEmail,
                        name: notification.refundOperatorName || "-",
                      })}
                    </Typography>
                  )}
                  {!!notification.refundError && (
                    <Typography color="error" variant="caption">
                      {notification.refundError}
                    </Typography>
                  )}
                </NotificationStack>
              }
            />
          ))}
        </Section>
      )}
      {!order.prepaidPlanId && (
        <Section title={tInventory("orderLots.title")}>
          <OrderLots
            itemNames={orderItemNames}
            orderId={order.id}
            organizationSlug={organizationSlug}
          />
        </Section>
      )}
    </DetailStack>
  );
};

export default OrderDetailDialog;
