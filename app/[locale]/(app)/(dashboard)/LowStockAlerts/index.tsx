"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useEffect } from "react";
import { useSWRConfig } from "swr";

import {
  useOrganization,
  useSelectedMemberRole,
  useSelectedOrganizationSlug,
} from "@/hooks/organizations";
import { useSession } from "@/hooks/useSession";
import { useSocketConnection } from "@/hooks/useSocketConnection";

import { joinMenuRoom, menuSocket } from "@/app/socket";

import type { LocalizedText } from "@/types/locale";

import { hasTwoFactorSession } from "@/utils/auth";
import { getErrorMessage } from "@/utils/errors";
import { localize } from "@/utils/locale";
import { hasRolePermission } from "@/utils/organizations";

const LowStockAlerts = () => {
  const format = useFormatter();
  const locale = useLocale();
  const tInventory = useTranslations("inventory");

  const organization = useOrganization(useSelectedOrganizationSlug());
  const role = useSelectedMemberRole();
  const session = useSession();
  // 兩步驟驗證頁也有這個元件，通過之前後端不讓加入門市
  const canReadInventory =
    !!session &&
    hasTwoFactorSession(session) &&
    hasRolePermission(role, { inventory: ["read"] });

  const { mutate } = useSWRConfig();

  const { isConnected } = useSocketConnection(menuSocket);

  useEffect(() => {
    if (!isConnected || !organization || !canReadInventory) return;

    const ingredientsUrl = `/api/organizations/${organization.slug}/ingredients`;

    const refreshIngredients = () =>
      mutate((key) => (Array.isArray(key) ? key[0] : key) === ingredientsUrl);

    const stopJoining = joinMenuRoom(
      "joinInventory",
      { organizationId: organization.id },
      {
        onError: (error, retrying) => {
          if (!retrying)
            enqueueSnackbar(getErrorMessage(error), { variant: "error" });

          refreshIngredients();
        },
        onJoined: refreshIngredients,
      },
    );

    const handleLowStock = ({
      ingredients,
      organizationId,
    }: {
      ingredients: { id: string; name: LocalizedText; oversold?: boolean }[];
      organizationId: string;
    }) => {
      if (organizationId !== organization.id) return;

      const namesOf = (matches: typeof ingredients) =>
        format.list(matches.map(({ name }) => localize(name, locale)));

      const oversold = ingredients.filter(({ oversold }) => oversold);
      const lowStock = ingredients.filter(({ oversold }) => !oversold);

      if (oversold.length)
        enqueueSnackbar(
          tInventory("ingredients.oversoldReached", {
            names: namesOf(oversold),
          }),
          { variant: "error" },
        );
      if (lowStock.length)
        enqueueSnackbar(
          tInventory("ingredients.lowStockReached", {
            names: namesOf(lowStock),
          }),
          { variant: "warning" },
        );
      const urls = new Set([
        ingredientsUrl,
        ...ingredients.flatMap(({ id }) => [
          `/api/ingredients/${id}/inventory-transactions`,
          `/api/ingredients/${id}/lots`,
        ]),
      ]);
      mutate((key) => urls.has(Array.isArray(key) ? key[0] : key));
    };

    menuSocket.on("lowStockReached", handleLowStock);

    return () => {
      stopJoining();
      menuSocket.off("lowStockReached", handleLowStock);
      menuSocket.emit("leaveInventory", {
        organizationId: organization.id,
      });
    };
  }, [
    canReadInventory,
    format,
    isConnected,
    locale,
    mutate,
    organization,
    tInventory,
  ]);

  return null;
};

export default LowStockAlerts;
