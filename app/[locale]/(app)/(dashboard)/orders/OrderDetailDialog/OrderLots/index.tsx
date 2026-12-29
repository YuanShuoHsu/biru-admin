"use client";

import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import useSWR from "swr";

import IncidentDialog, {
  INCIDENT_FORM_ID,
} from "../../../inventory/IncidentDialog";
import UntrackedIngredientsAlert from "../../../inventory/UntrackedIngredientsAlert";

import ErrorAlert from "@/components/ErrorAlert";

import { PLATFORM_TIMEZONE } from "@/constants/timezone";

import { Button, Link, Stack, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { OrderLot, OrderLotTrace } from "@/types/inventory";

import { getHref } from "@/utils/href";
import { localize } from "@/utils/locale";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

const LotRowStack = styled(Stack)(({ theme }) => ({
  justifyContent: "space-between",
  alignItems: "baseline",
  gap: theme.spacing(2),
}));

const QuantityTypography = styled(Typography)({
  flexShrink: 0,
});

const StartButton = styled(Button)({
  alignSelf: "flex-start",
});

interface OrderLotsProps {
  itemNames: Map<string, string>;
  orderId: string;
  organizationSlug: string;
}

const OrderLots = ({
  itemNames,
  orderId,
  organizationSlug,
}: OrderLotsProps) => {
  const { closeDialog, setDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const locale = useLocale();

  const tCommon = useTranslations("common");
  const tInventory = useTranslations("inventory");

  const [requested, setRequested] = useState(false);

  const {
    data: trace,
    error,
    isLoading,
  } = useSWR<OrderLotTrace>(
    requested &&
      `/api/organizations/${organizationSlug}/orders/${orderId}/ingredient-lots`,
  );

  const handleCreateIncident = () =>
    setDialog({
      content: (
        <IncidentDialog orderId={orderId} organizationSlug={organizationSlug} />
      ),
      formId: INCIDENT_FORM_ID,
      open: true,
      title: tInventory("incidents.actions.create.title"),
    });

  if (error) return <ErrorAlert />;

  if (!trace)
    return (
      <StartButton
        loading={isLoading}
        onClick={() => setRequested(true)}
        size="small"
        variant="outlined"
      >
        {tInventory("orderLots.check")}
      </StartButton>
    );

  const lotsById = new Map(trace.lots.map((lot) => [lot.id, lot]));

  const getDetails = ({
    expiresOn,
    orderItemIds,
    supplierLotNumber,
    usedInLotId,
  }: OrderLot) => {
    const usedInLot = usedInLotId ? lotsById.get(usedInLotId) : undefined;
    const items = orderItemIds.flatMap((id) => itemNames.get(id) ?? []);

    return [
      supplierLotNumber &&
        `${tInventory("supplierLotNumber.label")}${tCommon("colon")}${supplierLotNumber}`,
      expiresOn &&
        tInventory("orderLots.expiresOn", {
          date: format.dateTime(
            dayjs.tz(expiresOn, PLATFORM_TIMEZONE).toDate(),
            "date",
          ),
        }),
      usedInLot &&
        tInventory("orderLots.usedInLot", {
          name: localize(usedInLot.ingredientName, locale),
        }),
      items.length > 0 &&
        tInventory("orderLots.items", { items: format.list(items) }),
    ].filter(Boolean);
  };

  return (
    <>
      <Typography color="textSecondary" variant="body2">
        {tInventory(trace.lots.length ? "orderLots.notice" : "orderLots.empty")}
      </Typography>
      <UntrackedIngredientsAlert ingredients={trace.untrackedIngredients} />
      {trace.lots.map((lot) => (
        <LotRowStack direction="row" key={`${lot.usedInLotId}-${lot.id}`}>
          <Stack>
            <Link
              href={getHref(`/inventory/lot-trace/${lot.id}`, {
                organization: organizationSlug,
              })}
              onClick={closeDialog}
              underline="hover"
              variant="body2"
            >
              {localize(lot.ingredientName, locale)}
            </Link>
            {getDetails(lot).map((detail) => (
              <Typography
                color="textSecondary"
                key={String(detail)}
                variant="caption"
              >
                {detail}
              </Typography>
            ))}
          </Stack>
          {lot.usedQuantity && (
            <QuantityTypography variant="body2">
              {`${format.number(Number(lot.usedQuantity))} ${tInventory(`units.${lot.unitCode}`)}`}
            </QuantityTypography>
          )}
        </LotRowStack>
      ))}
      <StartButton
        onClick={handleCreateIncident}
        size="small"
        variant="outlined"
      >
        {tInventory("incidents.actions.create.title")}
      </StartButton>
    </>
  );
};

export default OrderLots;
