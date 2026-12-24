export const getReservationsUrl = (organizationSlug: string) =>
  `/api/organizations/${organizationSlug}/reservations/admin`;

export const getReservedTablesUrl = (organizationSlug: string) =>
  `${getReservationsUrl(organizationSlug)}/tables`;
