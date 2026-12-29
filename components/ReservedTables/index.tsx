"use client";

import { useFormatter, useTranslations } from "next-intl";
import useSWR from "swr";

import {
  RESERVATIONS_REFRESH_MS,
  WALK_IN_COLORS,
} from "@/constants/reservations";

import { useDepartReservation } from "@/hooks/useDepartReservation";

import { Logout } from "@mui/icons-material";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  Chip,
  Stack,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import type { ReservedTable } from "@/types/reservations";

import { getReservedTablesUrl } from "@/utils/reservations";

const TableList = styled("ul")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: `repeat(auto-fill, minmax(${theme.spacing(24)}, 1fr))`,
  gap: theme.spacing(1.5),
  margin: 0,
  padding: 0,
  listStyle: "none",
}));

const TableStack = styled(Stack)(({ theme }) => ({
  alignItems: "flex-start",
  gap: theme.spacing(0.5),
  padding: theme.spacing(1.5),
  border: `1px solid ${theme.vars.palette.divider}`,
  borderRadius: theme.shape.borderRadius,
}));

interface ReservedTablesProps {
  onDeparted: () => Promise<unknown>;
  onlyReserved?: boolean;
  organizationSlug: string;
}

const ReservedTables = ({
  onDeparted,
  onlyReserved = false,
  organizationSlug,
}: ReservedTablesProps) => {
  const depart = useDepartReservation(organizationSlug, onDeparted);

  const format = useFormatter();

  const tDiningTables = useTranslations("organizations.diningTables");
  const tReservations = useTranslations("reservations");

  const { data = [] } = useSWR<ReservedTable[]>(
    getReservedTablesUrl(organizationSlug),
    { refreshInterval: RESERVATIONS_REFRESH_MS },
  );

  const tables = data.filter(
    ({ nextStartAt, seatedUntil }) =>
      !onlyReserved || nextStartAt || seatedUntil,
  );

  if (!tables.length) return null;

  const formatTime = (value: string) =>
    format.dateTime(new Date(value), "time");

  return (
    <Card variant="outlined">
      <CardHeader
        slotProps={{ title: { component: "h2", variant: "h6" } }}
        subheader={tReservations("tables.hint")}
        title={tReservations("tables.label")}
      />
      <CardContent>
        <TableList>
          {tables.map(
            ({
              maxPartySize,
              minPartySize,
              nextStartAt,
              seatedReservation,
              seatedUntil,
              tableNumber,
              walkIn,
            }) => (
              <li key={tableNumber}>
                <TableStack>
                  <Typography variant="subtitle2">
                    {[
                      tDiningTables("table", { number: tableNumber }),
                      minPartySize === maxPartySize
                        ? tReservations("partySize", { count: maxPartySize })
                        : tReservations("partySizeRange", {
                            max: maxPartySize,
                            min: minPartySize,
                          }),
                    ].join(" ")}
                  </Typography>
                  <Chip
                    color={WALK_IN_COLORS[walkIn]}
                    label={tReservations(`tables.walkIn.${walkIn}`)}
                    size="small"
                    variant="outlined"
                  />
                  {seatedUntil && (
                    <Typography color="textSecondary" variant="body2">
                      {tReservations("tables.seatedUntil", {
                        time: formatTime(seatedUntil),
                      })}
                    </Typography>
                  )}
                  {nextStartAt && (
                    <Typography color="textSecondary" variant="body2">
                      {tReservations("tables.nextStartAt", {
                        time: formatTime(nextStartAt),
                      })}
                    </Typography>
                  )}
                  {seatedReservation && (
                    <Button
                      onClick={() => depart(seatedReservation)}
                      size="small"
                      startIcon={<Logout />}
                    >
                      {tReservations("actions.departed.title")}
                    </Button>
                  )}
                </TableStack>
              </li>
            ),
          )}
        </TableList>
      </CardContent>
    </Card>
  );
};

export default ReservedTables;
