"use client";

import useSWR from "swr";

import type { InventoryTransferListResponse } from "@/types/inventory";
import type { NavBadge } from "@/types/navItem";

import { fetcher } from "@/utils/fetcher";

const REFRESH_INTERVAL_MS = 60_000;

export const awaitingTransfersKey = (organizationSlug: string) =>
  `/api/organizations/${organizationSlug}/inventory/transfers?limit=1`;

export const useAwaitingTransferCount = (
  organizationSlug: string,
): NavBadge => {
  const { data, error } = useSWR(
    organizationSlug ? awaitingTransfersKey(organizationSlug) : null,
    (key: string) => fetcher<InventoryTransferListResponse>(key),
    { refreshInterval: REFRESH_INTERVAL_MS },
  );

  return error && !data ? "error" : (data?.awaitingReceipt ?? 0);
};
