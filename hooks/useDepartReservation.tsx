"use client";

import { useFormatter, useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useCallback } from "react";

import { useTablesLabel } from "@/hooks/useTablesLabel";

import { DialogContentText } from "@mui/material";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { SeatedReservation } from "@/types/reservations";

import { fetcher } from "@/utils/fetcher";
import { getReservationsUrl } from "@/utils/reservations";

export const useDepartReservation = (
  organizationSlug: string,
  onDeparted: () => Promise<unknown>,
) => {
  const { setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const tablesLabel = useTablesLabel();

  const tReservations = useTranslations("reservations");

  return useCallback(
    ({ id, name, startAt, tableNumbers }: SeatedReservation) => {
      const values = {
        name: name ?? tReservations("anonymous"),
        tables: tablesLabel(tableNumbers),
      };

      setDialog({
        content: (
          <DialogContentText>
            {tReservations.rich("actions.departed.confirm", {
              ...values,
              bold: (chunks) => <strong>{chunks}</strong>,
              time: format.dateTime(new Date(startAt), "time"),
            })}
          </DialogContentText>
        ),
        onConfirm: async () => {
          try {
            await fetcher(
              `${getReservationsUrl(organizationSlug)}/${id}/departure`,
              { method: "PATCH" },
            );

            enqueueSnackbar(tReservations("actions.departed.success", values), {
              variant: "success",
            });
          } finally {
            await onDeparted();
          }
        },
        open: true,
        title: tReservations("actions.departed.title"),
      });
    },
    [
      format,
      onDeparted,
      organizationSlug,
      setDialog,
      tablesLabel,
      tReservations,
    ],
  );
};
