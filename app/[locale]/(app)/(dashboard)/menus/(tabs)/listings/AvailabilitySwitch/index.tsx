"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useState } from "react";

import { apiClient } from "@/lib/api-client";

import { Switch } from "@mui/material";

import { getErrorMessage } from "@/utils/errors";

interface AvailabilitySwitchProps {
  inStock: boolean;
  mutate: () => Promise<unknown>;
  name: string;
  offerId: string;
}

const AvailabilitySwitch = ({
  inStock,
  mutate,
  name,
  offerId,
}: AvailabilitySwitchProps) => {
  const [pending, setPending] = useState(false);

  const tMenus = useTranslations("menus");

  const handleChange = async () => {
    const availability = inStock ? "SoldOut" : "InStock";

    setPending(true);

    try {
      await apiClient.PATCH("/api/offers/{offerId}/availability", {
        params: { path: { offerId } },
        body: { availability },
      });

      enqueueSnackbar(
        tMenus("listings.actions.toggleAvailability.success", {
          availability: tMenus(`availability.options.${availability}`),
          name,
        }),
        { variant: "success" },
      );
    } catch (error) {
      enqueueSnackbar(getErrorMessage(error), { variant: "error" });
    } finally {
      await mutate();
      setPending(false);
    }
  };

  return (
    <Switch
      checked={inStock}
      color="success"
      disabled={pending}
      onChange={() => void handleChange()}
      size="small"
      slotProps={{
        input: {
          "aria-label": tMenus("listings.actions.toggleAvailability.label", {
            name,
          }),
        },
      }}
    />
  );
};

export default AvailabilitySwitch;
