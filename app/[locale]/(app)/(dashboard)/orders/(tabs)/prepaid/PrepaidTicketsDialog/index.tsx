"use client";

import { useFormatter, useTranslations } from "next-intl";
import useSWR from "swr";

import ErrorAlert from "@/components/ErrorAlert";
import OrderLink from "@/components/OrderLink";

import {
  Chip,
  type ChipProps,
  CircularProgress,
  Divider,
  Stack,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";

import type { Organization } from "@/types/organizations";
import type { PurchasedPrepaidTicket } from "@/types/prepaid";

import { fetcher } from "@/utils/fetcher";

const TicketsStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1.5),
}));

const TicketStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(0.5),
}));

const ChipStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

const StyledCircularProgress = styled(CircularProgress)({
  alignSelf: "center",
});

const getTicketStatus = ({
  isRefunding,
  isReplaced,
  isReserved,
  status,
}: PurchasedPrepaidTicket) =>
  isReplaced
    ? "replaced"
    : isRefunding
      ? "refunding"
      : isReserved
        ? "reserved"
        : status;

const STATUS_COLORS: Record<
  ReturnType<typeof getTicketStatus>,
  ChipProps["color"]
> = {
  invalid: "default",
  redeemed: "default",
  refunded: "default",
  refunding: "warning",
  replaced: "default",
  reserved: "info",
  unused: "success",
};

interface PrepaidTicketsDialogProps {
  orderId: string;
  organization?: Organization;
}

const PrepaidTicketsDialog = ({
  orderId,
  organization,
}: PrepaidTicketsDialogProps) => {
  const { closeDialog } = useDialogStore((state) => state);

  const format = useFormatter();

  const tPrepaid = useTranslations("prepaid");

  const {
    data: tickets,
    error,
    mutate,
  } = useSWR<PurchasedPrepaidTicket[]>(
    `/api/organizations/${organization?.slug}/prepaid-purchases/${orderId}/tickets`,
    fetcher,
  );

  if (error) return <ErrorAlert onRetry={() => mutate()} />;
  if (!tickets)
    return (
      <StyledCircularProgress
        aria-label={tPrepaid("purchases.tickets.title")}
      />
    );
  if (!tickets.length)
    return (
      <Typography color="textSecondary" variant="body2">
        {tPrepaid("purchases.tickets.empty")}
      </Typography>
    );

  const hasSeveralSets = tickets.some(({ setNumber }) => setNumber > 1);

  return (
    <TicketsStack divider={<Divider />}>
      {tickets.map((ticket) => {
        const { id, redemption, setNumber, settleError, ticketNo, type } =
          ticket;
        const status = getTicketStatus(ticket);

        return (
          <TicketStack key={id}>
            <ChipStack direction="row">
              <Chip
                color={STATUS_COLORS[status]}
                label={tPrepaid(`purchases.tickets.status.${status}`)}
                size="small"
                variant="outlined"
              />
              <Typography variant="body2">
                {tPrepaid(`purchases.tickets.type.${type}`)}
              </Typography>
              {hasSeveralSets && (
                <Typography variant="body2">
                  {tPrepaid("purchases.set", { number: setNumber })}
                </Typography>
              )}
              {ticketNo && (
                <Typography color="textSecondary" variant="body2">
                  {tPrepaid("purchases.tickets.ticketNo", { ticketNo })}
                </Typography>
              )}
            </ChipStack>
            {redemption && (
              <Typography variant="body2">
                {redemption.redeemedAt
                  ? tPrepaid("purchases.tickets.redeemedAt", {
                      organizationName: redemption.organizationName,
                      time: format.dateTime(
                        new Date(redemption.redeemedAt),
                        "short",
                      ),
                    })
                  : tPrepaid("purchases.tickets.reservedAt", {
                      organizationName: redemption.organizationName,
                    })}{" "}
                {redemption.organizationId === organization?.id ? (
                  <OrderLink
                    confirmationNumber={redemption.confirmationNumber}
                    onClick={closeDialog}
                    organizationSlug={organization.slug}
                  />
                ) : (
                  redemption.confirmationNumber
                )}
              </Typography>
            )}
            {settleError && status !== "refunded" && (
              <Typography color="error" variant="body2">
                {tPrepaid(
                  redemption || ticket.isRefunding
                    ? "purchases.tickets.settleError"
                    : "purchases.tickets.refundRejected",
                  { reason: settleError },
                )}
              </Typography>
            )}
          </TicketStack>
        );
      })}
    </TicketsStack>
  );
};

export default PrepaidTicketsDialog;
