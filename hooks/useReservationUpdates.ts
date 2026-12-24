"use client";

import { enqueueSnackbar } from "notistack";
import { useCallback, useEffect } from "react";
import { useSWRConfig } from "swr";

import { useSocketConnection } from "@/hooks/useSocketConnection";

import { joinMenuRoom, menuSocket } from "@/app/socket";

import { getErrorMessage } from "@/utils/errors";
import { getReservationsUrl } from "@/utils/reservations";

export const useReservationUpdates = ({
  id: organizationId,
  slug: organizationSlug,
}: {
  id: string;
  slug: string;
}) => {
  const { mutate } = useSWRConfig();

  const { isConnected } = useSocketConnection(menuSocket);

  const refresh = useCallback(
    () =>
      mutate(
        (key) =>
          typeof key === "string" &&
          (key.startsWith(getReservationsUrl(organizationSlug)) ||
            key ===
              `/api/organizations/${organizationSlug}/special-hours/affected`),
      ),
    [mutate, organizationSlug],
  );

  useEffect(() => {
    if (!isConnected) return;

    const stopJoining = joinMenuRoom(
      "joinReservations",
      { organizationId },
      {
        onError: (error, retrying) => {
          if (!retrying)
            enqueueSnackbar(getErrorMessage(error), { variant: "error" });

          refresh();
        },
        onJoined: refresh,
      },
    );

    menuSocket.on("reservationsUpdated", refresh);

    return () => {
      stopJoining();
      menuSocket.off("reservationsUpdated", refresh);
      menuSocket.emit("leaveReservations", { organizationId });
    };
  }, [isConnected, organizationId, refresh]);

  return refresh;
};
