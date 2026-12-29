"use client";

import { useFormatter, useNow, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import useSWR from "swr";

import { MODE_COLORS } from "@/constants/orderMode";

import { useCountBelow } from "@/hooks/useCountBelow";
import { useOrderItemChoiceNames } from "@/hooks/useOrderItemName";
import { useOrderModeLabel } from "@/hooks/useOrderModeLabel";
import { useSocketConnection } from "@/hooks/useSocketConnection";
import { useWakeLock } from "@/hooks/useWakeLock";

import { usePathname, useRouter } from "@/i18n/navigation";

import { menuSocket } from "@/app/socket";

import ItemList from "./ItemList";

import { StyledTextField } from "@/components/OrganizationSelect";

import {
  Alert,
  Button,
  Card,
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
  KitchenStation,
} from "@/types/orders";
import type { Organization } from "@/types/organizations";

import {
  isChimeRunning,
  playChime,
  startChime,
  subscribeChime,
} from "@/utils/chime";
import { getErrorMessage } from "@/utils/errors";
import { getHref } from "@/utils/href";
import { rememberKitchenStation } from "@/utils/kitchenStation";

const POLL_INTERVAL_MS = 15_000;
const WARNING_MINUTES = 5;
const ERROR_MINUTES = 10;

const hasOwnCup = ({ addOns, modifiers }: KitchenOrderItem) =>
  [modifiers, ...(addOns || []).map((addOn) => addOn.modifiers)].some(
    (options) =>
      options?.some(({ customerProvidedCup }) => customerProvidedCup),
  );

type WaitColor = "error" | "warning";

const WaitCard = styled(Card, {
  shouldForwardProp: (prop) => prop !== "waitColor",
})<{ waitColor?: WaitColor }>(({ theme, waitColor }) => ({
  borderColor: waitColor
    ? theme.vars.palette[waitColor].main
    : theme.vars.palette.divider,
  borderWidth: 3,
  height: "100%",
}));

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

  const format = useFormatter();
  const now = useNow({ updateInterval: 30_000 });

  const tCommon = useTranslations("common");
  const tOrders = useTranslations("orders");

  const getOrderModeLabel = useOrderModeLabel();
  const getOrderItemChoiceNames = useOrderItemChoiceNames();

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

  const { data: orders = initialOrders } = useSWR<KitchenOrderResponse[]>(
    kitchenUrl,
    {
      fallbackData: initialOrders,
      refreshInterval: isConnected ? 0 : POLL_INTERVAL_MS,
    },
  );

  useEffect(() => {
    if (stations && requestedStationId)
      rememberKitchenStation(organizationId, stationId);
  }, [organizationId, requestedStationId, stationId, stations]);

  const { count: ordersBelow, listRef: ordersRef } =
    useCountBelow<HTMLDivElement>(
      orders.map(({ id }) => id).join(),
      "viewport",
    );

  const chimeRunning = useSyncExternalStore(
    subscribeChime,
    isChimeRunning,
    () => false,
  );
  const [chimeStarting, setChimeStarting] = useState(false);

  // 從主畫面開啟時瀏覽器允許直接出聲；不允許時會等使用者按「開始」
  // https://developer.chrome.com/blog/autoplay
  useEffect(() => {
    startChime().catch(() => undefined);
  }, []);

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

  const handleStart = async () => {
    setChimeStarting(true);

    try {
      await startChime();
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    } finally {
      setChimeStarting(false);
    }
  };

  const handleStationChange = ({
    target: { value },
  }: React.ChangeEvent<HTMLInputElement>) => {
    rememberKitchenStation(organizationId, value);
    router.push(
      getHref(pathname, { organization: organizationSlug, stationId: value }),
    );
  };

  const getWaitColor = (waitingSince: Date): WaitColor | undefined => {
    const waitedMinutes = (now.getTime() - waitingSince.getTime()) / 60_000;

    if (waitedMinutes >= ERROR_MINUTES) return "error";
    if (waitedMinutes >= WARNING_MINUTES) return "warning";
  };

  const allDayCounts = new Map<string, { label: string; quantity: number }>();
  for (const { items } of orders)
    for (const item of items) {
      const remaining = item.orderQuantity - item.refundedQuantity;
      if (remaining <= 0) continue;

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
    const details = [
      getOrderItemChoiceNames(item),
      item.participantNickname &&
        tOrders("detail.items.participant", {
          nickname: item.participantNickname,
        }),
    ]
      .filter(Boolean)
      .join(tCommon("delimiter"));

    return (
      <ListItem key={item.id}>
        <ItemText
          done={refunded}
          primary={`${item.menuItemName} ${tCommon("multiply")} ${item.orderQuantity - item.refundedQuantity}`}
          secondary={
            refunded ? (
              tOrders("kitchen.refunded")
            ) : (
              <ItemDetailStack>
                {hasOwnCup(item) && (
                  <Chip
                    color="warning"
                    label={tOrders("kitchen.ownCup")}
                    size="small"
                  />
                )}
                {details}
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
        {!chimeRunning && (
          <Alert
            action={
              <Button
                color="inherit"
                loading={chimeStarting}
                onClick={handleStart}
                size="small"
              >
                {tOrders("kitchen.sound.start")}
              </Button>
            }
            severity="info"
          >
            {tOrders("kitchen.sound.hint")}
          </Alert>
        )}
      </HeaderStack>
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
          const waitingSince = new Date(
            order.pickupTime ?? order.paymentDate ?? order.orderDate,
          );
          const waitColor = getWaitColor(waitingSince);

          return (
            <Grid key={order.id} size={{ xs: 12, sm: 6, md: 4, xl: 3 }}>
              <WaitCard variant="outlined" waitColor={waitColor}>
                <CardContent>
                  <HeaderStack direction="row">
                    <Typography variant="h4">{order.orderNumber}</Typography>
                    <Chip
                      color={MODE_COLORS[order.mode]}
                      label={getOrderModeLabel(order.mode, order.tableNumber)}
                      variant="outlined"
                    />
                    <Chip
                      color={waitColor ?? "default"}
                      label={format.relativeTime(waitingSince, {
                        now,
                        unit: "minute",
                      })}
                    />
                  </HeaderStack>
                  {order.customer.remark && (
                    <Alert icon={false} severity="info">
                      {order.customer.remark}
                    </Alert>
                  )}
                  <ItemList itemIds={order.items.map(({ id }) => id)}>
                    {order.items.map(renderItem)}
                  </ItemList>
                </CardContent>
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
