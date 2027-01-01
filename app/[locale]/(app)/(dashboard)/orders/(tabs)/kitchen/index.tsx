"use client";

import { useNow, useTranslations } from "next-intl";
import { closeSnackbar, enqueueSnackbar } from "notistack";
import { useEffect, useRef, useState } from "react";
import useSWR from "swr";

import { MODE_COLORS } from "@/constants/orderMode";

import { useCountBelow } from "@/hooks/useCountBelow";
import { useOrderItemChoiceLines } from "@/hooks/useOrderItemChoiceLines";
import { useOrderModeLabel } from "@/hooks/useOrderModeLabel";
import { useSocketConnection } from "@/hooks/useSocketConnection";
import { useWakeLock } from "@/hooks/useWakeLock";

import { usePathname, useRouter } from "@/i18n/navigation";

import { menuSocket } from "@/app/socket";

import ItemList from "./ItemList";

import ChimeSnackbar from "@/app/[locale]/(app)/(dashboard)/orders/ChimeSnackbar";
import DeliveryPlatformChip from "@/app/[locale]/(app)/(dashboard)/orders/DeliveryPlatformChip";
import OrderWaitChip from "@/app/[locale]/(app)/(dashboard)/orders/OrderWaitChip";
import ChoiceLines from "@/components/ChoiceLines";
import { StyledTextField } from "@/components/OrganizationSelect";

import {
  Alert,
  Button,
  Card,
  CardActions,
  CardContent,
  Chip,
  Grid,
  ListItem,
  ListItemText,
  MenuItem,
  Stack,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import type {
  KitchenOrderItem,
  KitchenOrderResponse,
  KitchenPreparationResponse,
  KitchenStation,
} from "@/types/orders";
import type { Organization } from "@/types/organizations";

import { playChime } from "@/utils/chime";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";
import { getHref } from "@/utils/href";
import { rememberKitchenStation } from "@/utils/kitchenStation";
import {
  getWaitColor,
  getWaitingSince,
  type WaitColor,
} from "@/utils/orderWait";

const POLL_INTERVAL_MS = 15_000;
const UNDO_DURATION_MS = 10_000;

const hasOwnCup = ({ addOns, modifiers }: KitchenOrderItem) =>
  [modifiers, ...(addOns || []).map((addOn) => addOn.modifiers)].some(
    (options) =>
      options?.some(({ customerProvidedCup }) => customerProvidedCup),
  );

const WaitCard = styled(Card, {
  shouldForwardProp: (prop) => prop !== "waitColor",
})<{ waitColor?: WaitColor }>(({ theme, waitColor }) => ({
  borderColor: waitColor
    ? theme.vars.palette[waitColor].main
    : theme.vars.palette.divider,
  borderWidth: 3,
  display: "flex",
  flexDirection: "column",
  height: "100%",
}));

const OrderCardContent = styled(CardContent)({
  flex: 1,
});

const HeaderStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  flexWrap: "wrap",
  gap: theme.spacing(1),
  justifyContent: "space-between",
}));

const AllDayStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

const MoreOrdersChip = styled(Chip)(({ theme }) => ({
  alignSelf: "center",
  bottom: theme.spacing(2),
  boxShadow: theme.vars.shadows[4],
  position: "sticky",
}));

const ItemDetailStack = styled(Stack)(({ theme }) => ({
  alignItems: "flex-start",
  gap: theme.spacing(0.5),
}));

const ItemText = styled(ListItemText, {
  shouldForwardProp: (prop) => prop !== "done",
})<{ done: boolean }>(({ done }) => ({
  textDecoration: done ? "line-through" : "none",
}));

interface OrdersKitchenProps {
  orders: KitchenOrderResponse[];
  organization: Organization;
  stationId?: string;
}

const OrdersKitchen = ({
  orders: initialOrders,
  organization: { id: organizationId, slug: organizationSlug },
  stationId: requestedStationId,
}: OrdersKitchenProps) => {
  const pathname = usePathname();
  const router = useRouter();

  const now = useNow({ updateInterval: 30_000 });

  const tCommon = useTranslations("common");
  const tOrders = useTranslations("orders");

  const getOrderModeLabel = useOrderModeLabel();
  const getOrderItemChoiceLines = useOrderItemChoiceLines({ compact: true });

  const { isConnected } = useSocketConnection(menuSocket);
  useWakeLock();

  const ordersUrl = `/api/organizations/${organizationSlug}/orders`;

  const { data: stations } = useSWR<KitchenStation[]>(
    `/api/organizations/${organizationSlug}/kitchen-stations`,
    { refreshInterval: POLL_INTERVAL_MS },
  );

  const stationId =
    stations && !stations.some(({ id }) => id === requestedStationId)
      ? undefined
      : requestedStationId;

  const kitchenUrl = getHref(`${ordersUrl}/kitchen`, { stationId });

  const { data: orders = initialOrders, mutate } = useSWR<
    KitchenOrderResponse[]
  >(kitchenUrl, {
    fallbackData: initialOrders,
    refreshInterval: isConnected ? 0 : POLL_INTERVAL_MS,
  });

  useEffect(() => {
    if (stations && requestedStationId)
      rememberKitchenStation(organizationId, stationId);
  }, [organizationId, requestedStationId, stationId, stations]);

  const { count: ordersBelow, listRef: ordersRef } =
    useCountBelow<HTMLDivElement>(
      orders.map(({ id }) => id).join(),
      "viewport",
    );

  const seenOrdersRef = useRef({
    kitchenUrl,
    orderIds: new Set(initialOrders.map(({ id }) => id)),
  });

  useEffect(() => {
    const seen = seenOrdersRef.current;

    if (
      seen.kitchenUrl === kitchenUrl &&
      orders.some(({ id }) => !seen.orderIds.has(id))
    )
      playChime();

    seenOrdersRef.current = {
      kitchenUrl,
      orderIds: new Set(orders.map(({ id }) => id)),
    };
  }, [kitchenUrl, orders]);

  const handleStationChange = ({
    target: { value },
  }: React.ChangeEvent<HTMLInputElement>) => {
    rememberKitchenStation(organizationId, value);
    router.push(
      getHref(pathname, { organization: organizationSlug, stationId: value }),
    );
  };

  const [preparingOrderIds, setPreparingOrderIds] = useState<
    ReadonlySet<string>
  >(new Set());

  const handleUndoPrepare = async ({
    id,
    orderNumber,
  }: KitchenOrderResponse) => {
    try {
      await fetcher(getHref(`${ordersUrl}/${id}/preparation`, { stationId }), {
        method: "DELETE",
      });
      enqueueSnackbar(tOrders("kitchen.prepare.undone", { orderNumber }));
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    } finally {
      await mutate();
    }
  };

  const handlePrepare = async (order: KitchenOrderResponse) => {
    const { id, orderNumber } = order;
    setPreparingOrderIds((ids) => new Set(ids).add(id));

    try {
      const { orderStatus } = await fetcher<KitchenPreparationResponse>(
        `${ordersUrl}/${id}/preparation`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ stationId }),
        },
      );

      if (orderStatus === "OrderPickupAvailable")
        enqueueSnackbar(tOrders("kitchen.prepare.ready", { orderNumber }), {
          variant: "success",
        });
      else
        enqueueSnackbar(tOrders("kitchen.prepare.waiting", { orderNumber }), {
          action: (snackbarId) => (
            <Button
              color="inherit"
              onClick={() => {
                closeSnackbar(snackbarId);
                void handleUndoPrepare(order);
              }}
              size="small"
            >
              {tOrders("kitchen.prepare.undo")}
            </Button>
          ),
          autoHideDuration: UNDO_DURATION_MS,
          variant: "success",
        });
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    } finally {
      await mutate();
      setPreparingOrderIds((ids) => {
        const rest = new Set(ids);
        rest.delete(id);

        return rest;
      });
    }
  };

  const allDayCounts = new Map<string, { label: string; quantity: number }>();
  for (const { items } of orders)
    for (const item of items) {
      const remaining = item.orderQuantity - item.refundedQuantity;
      if (remaining <= 0 || item.isPrepared) continue;

      for (const { comboGroupId, menuItemId, menuItemName, modifiers } of [
        { ...item, comboGroupId: undefined },
        ...(item.addOns ?? []),
      ]) {
        const routedMenuItemId = comboGroupId ? menuItemId : item.menuItemId;
        if (item.otherStationMenuItemIds.includes(routedMenuItemId)) continue;

        const size = modifiers?.find(({ cupSize }) => cupSize);
        const key = `${menuItemId}:${size?.cupSize ?? ""}`;
        const label = size
          ? `${menuItemName}${tCommon("parenthesisOpen")}${size.modifierName}${tCommon("parenthesisClose")}`
          : menuItemName;

        allDayCounts.set(key, {
          label,
          quantity: (allDayCounts.get(key)?.quantity ?? 0) + remaining,
        });
      }
    }

  const renderItem = (item: KitchenOrderItem) => {
    const refunded = item.refundedQuantity >= item.orderQuantity;

    return (
      <ListItem key={item.id}>
        <ItemText
          done={refunded || item.isPrepared}
          primary={`${item.menuItemName} ${tCommon("multiply")} ${item.orderQuantity - item.refundedQuantity}`}
          secondary={
            refunded || item.isPrepared ? (
              tOrders(refunded ? "kitchen.refunded" : "kitchen.prepare.done")
            ) : (
              <ItemDetailStack>
                {hasOwnCup(item) && (
                  <Chip
                    color="warning"
                    label={tOrders("kitchen.ownCup")}
                    size="small"
                  />
                )}
                <div>
                  <ChoiceLines lines={getOrderItemChoiceLines(item)} />
                  {item.participantNickname &&
                    tOrders("detail.items.participant", {
                      nickname: item.participantNickname,
                    })}
                </div>
              </ItemDetailStack>
            )
          }
          slotProps={{
            primary: { variant: "h6" },
            secondary: { component: "div" },
          }}
        />
      </ListItem>
    );
  };

  return (
    <Stack spacing={2}>
      <HeaderStack direction="row">
        {stations && (stations.length > 1 || stationId) && (
          <StyledTextField
            label={tOrders("kitchen.station.label")}
            onChange={handleStationChange}
            select
            size="small"
            slotProps={{
              inputLabel: { shrink: true },
              select: { displayEmpty: true },
            }}
            value={stationId ?? ""}
          >
            <MenuItem value="">{tOrders("kitchen.station.all")}</MenuItem>
            {stations.map(({ id, name }) => (
              <MenuItem key={id} value={id}>
                {name}
              </MenuItem>
            ))}
          </StyledTextField>
        )}
      </HeaderStack>
      <ChimeSnackbar hint={tOrders("kitchen.sound.hint")} />
      {!isConnected && (
        <Alert severity="warning">
          {tOrders("kitchen.disconnected", {
            seconds: POLL_INTERVAL_MS / 1000,
          })}
        </Alert>
      )}
      {orders.length ? (
        <HeaderStack direction="row">
          <Typography variant="h6">
            {tOrders("kitchen.orderCount", { count: orders.length })}
          </Typography>
          {!!allDayCounts.size && (
            <AllDayStack direction="row">
              <Typography color="textSecondary">
                {tOrders("kitchen.allDay")}
              </Typography>
              {[...allDayCounts].map(([key, { label, quantity }]) => (
                <Chip
                  key={key}
                  label={`${label} ${tCommon("multiply")} ${quantity}`}
                />
              ))}
            </AllDayStack>
          )}
        </HeaderStack>
      ) : (
        <Typography color="textSecondary">
          {tOrders("kitchen.empty")}
        </Typography>
      )}
      <Grid container ref={ordersRef} spacing={2}>
        {orders.map((order) => {
          const waitColor = getWaitColor(getWaitingSince(order), now);

          return (
            <Grid key={order.id} size={{ xs: 12, sm: 6, md: 4, xl: 3 }}>
              <WaitCard variant="outlined" waitColor={waitColor}>
                <OrderCardContent>
                  <HeaderStack direction="row">
                    <Typography variant="h4">{order.orderNumber}</Typography>
                    <Chip
                      color={MODE_COLORS[order.mode]}
                      label={getOrderModeLabel(order.mode, order.tableNumber)}
                      variant="outlined"
                    />
                    <DeliveryPlatformChip paymentMethod={order.paymentMethod} />
                    <OrderWaitChip order={order} />
                  </HeaderStack>
                  {order.customer.remark && (
                    <Alert icon={false} severity="info">
                      {order.customer.remark}
                    </Alert>
                  )}
                  <ItemList itemIds={order.items.map(({ id }) => id)}>
                    {order.items.map(renderItem)}
                  </ItemList>
                </OrderCardContent>
                <CardActions>
                  <Button
                    fullWidth
                    loading={preparingOrderIds.has(order.id)}
                    onClick={() => handlePrepare(order)}
                    size="large"
                    variant="contained"
                  >
                    {tOrders("kitchen.prepare.label")}
                  </Button>
                </CardActions>
              </WaitCard>
            </Grid>
          );
        })}
      </Grid>
      {!!ordersBelow && (
        <MoreOrdersChip
          color="warning"
          label={tOrders("kitchen.moreOrders", { count: ordersBelow })}
        />
      )}
    </Stack>
  );
};

export default OrdersKitchen;
