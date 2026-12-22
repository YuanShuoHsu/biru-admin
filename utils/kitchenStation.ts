// https://nextjs.org/docs/app/guides/preventing-flash-before-hydration#storing-the-theme-in-a-cookie

const MAX_AGE_SECONDS = 365 * 24 * 60 * 60;

export const getKitchenStationCookieName = (organizationId: string) =>
  `kitchen-station-${organizationId}`;

export const rememberKitchenStation = (
  organizationId: string,
  stationId: string | undefined,
) => {
  document.cookie = [
    `${getKitchenStationCookieName(organizationId)}=${encodeURIComponent(stationId ?? "")}`,
    "path=/",
    `max-age=${stationId ? MAX_AGE_SECONDS : 0}`,
    "SameSite=Lax",
  ].join("; ");
};
