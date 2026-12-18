export const PICKUP_MAX_ADVANCE_DAYS = 30;

export const getPickupMaxLeadMinutes = (advanceDays: number) =>
  (advanceDays + 1) * 24 * 60 - 1;
