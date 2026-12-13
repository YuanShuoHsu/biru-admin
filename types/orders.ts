import {
  type components,
  orderFilterFieldValues,
  orderSortFieldValues,
  storeOrderReviewFilterFieldValues,
  storeOrderReviewSortFieldValues,
} from "@/types/api";

export type CreateOrderDto = components["schemas"]["CreateOrderDto"];
export type CreateOrderPayment = CreateOrderDto["payment"];
export type OrderResponse = components["schemas"]["OrderResponseDto"];
export type UserOrderResponse = components["schemas"]["UserOrderResponseDto"];
export type OrderItemResponse = components["schemas"]["OrderItemResponseDto"];
export type MenuItemSalesResponse =
  components["schemas"]["MenuItemSalesResponseDto"];
export type OrderStatsResponse = components["schemas"]["OrderStatsResponseDto"];
export type AdminOrderBoardColumn =
  components["schemas"]["AdminOrderBoardColumnDto"];
export type AdminOrderResponse = components["schemas"]["AdminOrderResponseDto"];
export type AdminOrderListResponse =
  components["schemas"]["AdminOrderListResponseDto"];
export type KitchenOrderResponse =
  components["schemas"]["KitchenOrderResponseDto"];
export type KitchenOrderItem = components["schemas"]["KitchenOrderItemDto"];
export type PrepEstimate = components["schemas"]["PrepEstimateResponseDto"];
export type PrepTimeResponse = components["schemas"]["PrepTimeResponseDto"];
export type OrderInvoice = components["schemas"]["OrderInvoiceDto"];

export type OrderInvoicePrint = components["schemas"]["OrderInvoicePrintDto"];
export type OrderInvoiceVerification =
  components["schemas"]["OrderInvoiceVerificationDto"];
export type PrintJob = components["schemas"]["PrintJobDto"];
export type PrintJobStatus = components["schemas"]["PrintJobStatus"];
export type ResolvePrintJobDto = components["schemas"]["ResolvePrintJobDto"];
export type OrderTicketJob = components["schemas"]["OrderTicketJobDto"];
export type CreateOrderTicketPrinterDto =
  components["schemas"]["CreateOrderTicketPrinterDto"];
export type UpdateOrderTicketPrinterDto =
  components["schemas"]["UpdateOrderTicketPrinterDto"];
export type ReprintOrderTicketDto =
  components["schemas"]["ReprintOrderTicketDto"];
export type KitchenStation = components["schemas"]["KitchenStationResponseDto"];
export type CreateKitchenStationDto =
  components["schemas"]["CreateKitchenStationDto"];
export type UpdateKitchenStationDto =
  components["schemas"]["UpdateKitchenStationDto"];
export type OrderTicketPrinterStatus =
  components["schemas"]["OrderTicketPrinterStatusDto"];
export type ResetInvoicePrintDto =
  components["schemas"]["ResetInvoicePrintDto"];
export type VoidInvoiceDto = components["schemas"]["VoidInvoiceDto"];
export type OrderVoidedInvoice = components["schemas"]["VoidedInvoiceDto"];
export type OrderPaymentNotification =
  components["schemas"]["OrderPaymentNotificationDto"];
export type OrderRefund = components["schemas"]["OrderRefundDto"];
export type CreateOrderRefundDto =
  components["schemas"]["CreateOrderRefundDto"];
export type OrderRefundPreview = components["schemas"]["OrderRefundPreviewDto"];
export type PreviewOrderRefundDto =
  components["schemas"]["PreviewOrderRefundDto"];
export type OrderTransition = components["schemas"]["OrderTransitionDto"];
export type StoreOrderReview = components["schemas"]["StoreOrderReviewDto"];
export type StoreOrderReviewListResponse =
  components["schemas"]["StoreOrderReviewListResponseDto"];
export type ReplyOrderReviewDto = components["schemas"]["ReplyOrderReviewDto"];

export type OrderMode = OrderResponse["mode"];
export type OrderPaymentMethod = OrderResponse["paymentMethod"];
export type OrderStatus = OrderResponse["orderStatus"];
export type OrderFlowStatus = components["schemas"]["OrderFlowStatus"];
export type OrderBoardStatus = components["schemas"]["OrderBoardStatus"];
export type InvoiceStatus = components["schemas"]["InvoiceStatus"];
export type RefundInvoiceAction = components["schemas"]["RefundInvoiceAction"];
export type RefundStatus = components["schemas"]["RefundStatus"];

export type OrderFilterField = (typeof orderFilterFieldValues)[number];
export type OrderSortField = (typeof orderSortFieldValues)[number];
export type StoreOrderReviewFilterField =
  (typeof storeOrderReviewFilterFieldValues)[number];
export type StoreOrderReviewSortField =
  (typeof storeOrderReviewSortFieldValues)[number];
export type DineInTableTokenResponse =
  components["schemas"]["DineInTableTokenResponseDto"];
export type OrderModeTokenResponse =
  components["schemas"]["OrderModeTokenResponseDto"];
export type OrderQrSecretResponse =
  components["schemas"]["OrderQrSecretResponseDto"];
