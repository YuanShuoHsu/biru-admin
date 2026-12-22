"use client";

import { useSearchParams } from "next/navigation";
import { enqueueSnackbar } from "notistack";
import { useEffect } from "react";
import { useSWRConfig } from "swr";

import { useOrganization } from "@/hooks/organizations";
import { useSocketConnection } from "@/hooks/useSocketConnection";

import { emitMenuWithAck, menuSocket } from "@/app/socket";

import RouteTabs from "@/components/RouteTabs";

import { coalesce } from "@/utils/coalesce";
import { getErrorMessage } from "@/utils/errors";

const OrdersTabsLayout = ({ children }: { children: React.ReactNode }) => {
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
          key ===
            `/api/organizations/${organization.slug}/special-hours/affected` ||
          (Array.isArray(key) && key[0] === ordersUrl),
      );

    const coalescedUpdate = coalesce(handleUpdate);

    emitMenuWithAck("joinOrdersBoard", {
      organizationId: organization.id,
    })
      .then(handleUpdate)
      .catch((error) =>
        enqueueSnackbar(getErrorMessage(error), { variant: "error" }),
      );

    menuSocket.on("orderUpdated", coalescedUpdate.run);

    return () => {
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
        ariaLabel="orders tabs"
        tabs={[
          { path: "/orders/board" },
          { path: "/orders/kitchen" },
          { path: "/orders/list" },
          { path: "/orders/reviews" },
        ]}
      />
      {children}
    </>
  );
};

export default OrdersTabsLayout;
