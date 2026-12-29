"use client";

import { useFormatter, useNow, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import useSWR from "swr";

import { useSocketConnection } from "@/hooks/useSocketConnection";

import { menuSocket } from "@/app/socket";

import { Alert, AlertTitle, Button, Typography } from "@mui/material";

import type { ServiceCallResponse } from "@/types/serviceCalls";

import {
  isChimeRunning,
  playChime,
  startChime,
  subscribeChime,
} from "@/utils/chime";
import { getErrorMessage } from "@/utils/errors";
import { fetcher } from "@/utils/fetcher";

const OVERDUE_MS = 3 * 60_000;
const POLL_INTERVAL_MS = 15_000;

interface ServiceCallsProps {
  organizationSlug: string;
}

const ServiceCalls = ({ organizationSlug }: ServiceCallsProps) => {
  const format = useFormatter();
  const now = useNow({ updateInterval: 30_000 });

  const tCommon = useTranslations("common");
  const tOrder = useTranslations("order");

  const tOrders = useTranslations("orders");

  const tStoreLayout = useTranslations("storeLayout");

  const [pendingCallId, setPendingCallId] = useState<string | null>(null);
  const [chimeStarting, setChimeStarting] = useState(false);

  const chimeRunning = useSyncExternalStore(
    subscribeChime,
    isChimeRunning,
    () => false,
  );

  const seenCallIdsRef = useRef<Set<string> | null>(null);

  const { isConnected } = useSocketConnection(menuSocket);

  const callsUrl = `/api/organizations/${organizationSlug}/service-calls`;

  const { data: calls, mutate } = useSWR<ServiceCallResponse[]>(callsUrl, {
    refreshInterval: isConnected ? 0 : POLL_INTERVAL_MS,
  });

  useEffect(() => {
    // https://developer.chrome.com/blog/autoplay
    startChime().catch(() => undefined);
  }, []);

  useEffect(() => {
    const handleUpdate = () => void mutate();

    menuSocket.on("serviceCallsUpdated", handleUpdate);

    return () => {
      menuSocket.off("serviceCallsUpdated", handleUpdate);
    };
  }, [mutate]);

  useEffect(() => {
    if (!calls) return;

    const seen = seenCallIdsRef.current;

    if (calls.some(({ id, status }) => status === "pending" && !seen?.has(id)))
      playChime();

    seenCallIdsRef.current = new Set(calls.map(({ id }) => id));
  }, [calls]);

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

  const handleRespond = async ({ id, status }: ServiceCallResponse) => {
    setPendingCallId(id);

    try {
      await fetcher(
        `${callsUrl}/${id}/${status === "pending" ? "accept" : "complete"}`,
        { method: "POST" },
      );
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    } finally {
      await mutate().catch(() => undefined);
      setPendingCallId(null);
    }
  };

  return (
    <>
      {!chimeRunning && (
        <Alert
          action={
            <Button
              color="inherit"
              loading={chimeStarting}
              onClick={handleStart}
              size="small"
            >
              {tOrders("board.serviceCalls.start")}
            </Button>
          }
          severity="info"
        >
          {tOrders("board.serviceCalls.sound")}
        </Alert>
      )}
      {calls?.map((call) => {
        const createdAt = new Date(call.createdAt);
        const isPending = call.status === "pending";

        return (
          <Alert
            action={
              <Button
                color="inherit"
                disabled={!!pendingCallId}
                loading={pendingCallId === call.id}
                onClick={() => handleRespond(call)}
                size="small"
                variant="outlined"
              >
                {tOrders(
                  `board.serviceCalls.${isPending ? "accept" : "complete"}`,
                )}
              </Button>
            }
            key={call.id}
            severity={
              !isPending
                ? "info"
                : now.getTime() - createdAt.getTime() >= OVERDUE_MS
                  ? "error"
                  : "warning"
            }
          >
            <AlertTitle>
              {[
                tOrder("mode.dineIn.tableNumber.value", {
                  tableNumber: call.tableNumber,
                }),
                call.floor && tStoreLayout(`floors.${call.floor}`),
                tOrders(`board.serviceCalls.type.${call.type}`),
              ]
                .filter(Boolean)
                .join(tCommon("delimiter"))}
            </AlertTitle>
            <Typography variant="body2">
              {format.relativeTime(createdAt, { now, unit: "minute" })}
            </Typography>
            {!isPending && (
              <Typography variant="body2">
                {tOrders("board.serviceCalls.accepted", {
                  name: call.acceptedByName ?? call.acceptedByEmail ?? "",
                })}
              </Typography>
            )}
          </Alert>
        );
      })}
    </>
  );
};

export default ServiceCalls;
