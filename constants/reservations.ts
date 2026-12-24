import type { ChipProps } from "@mui/material";

import type { ReservationStatus, ReservedTable } from "@/types/reservations";

export const RESERVATIONS_REFRESH_MS = 60_000;

export const RESERVATION_STATUS_COLORS: Record<
  ReservationStatus,
  ChipProps["color"]
> = {
  booked: "warning",
  cancelled: "default",
  noShow: "error",
  seated: "success",
};

export const WALK_IN_COLORS: Record<
  ReservedTable["walkIn"],
  ChipProps["color"]
> = {
  any: "success",
  group: "warning",
  unavailable: "error",
};
