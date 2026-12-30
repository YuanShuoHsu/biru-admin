import type { components } from "@/types/api";

export type AdminReservation = components["schemas"]["AdminReservationDto"];
export type AdminReservationsResponse =
  components["schemas"]["AdminReservationsResponseDto"];
export type MoveReservationDto = components["schemas"]["MoveReservationDto"];
export type OverdueReservationDay =
  components["schemas"]["OverdueReservationDayDto"];
export type ReservationStatus = AdminReservation["status"];
export type ReservedTable = components["schemas"]["ReservedTableDto"];
export type SeatedReservation = components["schemas"]["SeatedReservationDto"];
