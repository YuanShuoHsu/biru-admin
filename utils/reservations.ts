export const getReservationsUrl = (organizationSlug: string) =>
  `/api/organizations/${organizationSlug}/reservations/admin`;

export const getReservedTablesUrl = (organizationSlug: string) =>
  `${getReservationsUrl(organizationSlug)}/tables`;

export const getOverdueReservationDaysUrl = (organizationSlug: string) =>
  `${getReservationsUrl(organizationSlug)}/overdue-days`;
