"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { enqueueSnackbar } from "notistack";
import { useEffect } from "react";
import { useSWRConfig } from "swr";

import { useOrganization } from "@/hooks/organizations";
import { useSocketConnection } from "@/hooks/useSocketConnection";

import { joinMenuRoom, menuSocket } from "@/app/socket";

import RouteTabs from "@/components/RouteTabs";

import { coalesce } from "@/utils/coalesce";
import { getErrorMessage } from "@/utils/errors";

const OrdersTabsLayout = ({ children }: { children: React.ReactNode }) => {
  const tOrders = useTranslations("orders");

  const organization = useOrganization(useSearchParams().get("organization"));

  const { mutate } = useSWRConfig();

  const { isConnected } = useSocketConnection(menuSocket);

  useEffect(() => {
    if (!isConnected || !organization) return;

    const ordersUrl = `/api/organizations/${organization.slug}/orders`;

    const handleUpdate = () =>
      mutate(
        (key) =>
          key === `${ordersUrl}/board/admin` ||
          (typeof key === "string" && key.startsWith(`${ordersUrl}/kitchen`)) ||
          key === `/api/organizations/${organization.slug}/ecpay/attention` ||
          key === `/api/organizations/${organization.slug}/service-calls` ||
          key ===
            `/api/organizations/${organization.slug}/special-hours/affected` ||
          (Array.isArray(key) && key[0] === ordersUrl),
      );

    const coalescedUpdate = coalesce(handleUpdate);

    const stopJoining = joinMenuRoom(
      "joinOrdersBoard",
      { organizationId: organization.id },
      {
        onError: (error, retrying) => {
          if (!retrying)
            enqueueSnackbar(getErrorMessage(error), { variant: "error" });

          handleUpdate();
        },
        onJoined: handleUpdate,
      },
    );

    menuSocket.on("orderUpdated", coalescedUpdate.run);

    return () => {
      stopJoining();
      menuSocket.off("orderUpdated", coalescedUpdate.run);
      coalescedUpdate.cancel();
      menuSocket.emit("leaveOrdersBoard", {
        organizationId: organization.id,
      });
    };
  }, [isConnected, mutate, organization]);

  return (
    <>
      <RouteTabs
        ariaLabel={tOrders("label")}
        tabs={[
          { path: "/orders/board" },
          { path: "/orders/kitchen" },
          { path: "/orders/list" },
          { path: "/orders/reviews" },
          { path: "/orders/prepaid" },
        ]}
      />
      {children}
    </>
  );
};

export default OrdersTabsLayout;
