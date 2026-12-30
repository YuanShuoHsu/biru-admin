import { type APIRequestContext, expect } from "@playwright/test";
import { randomInt } from "node:crypto";

import { API_URL, getJson } from "./catalogItems";

interface Ticket {
  id: string;
  ticketNumber: string;
}

const newPhone = () => `09${String(randomInt(1e8)).padStart(8, "0")}`;

const waitlistUrl = (slug: string) =>
  `${API_URL}/api/organizations/${slug}/waitlist`;

export const ticketsUrl = (slug: string) => `${waitlistUrl(slug)}/tickets`;

export const registerTicket = async (
  storeAdmin: APIRequestContext,
  slug: string,
  { name = "Guest", partySize = 2 } = {},
) => {
  // 取號須先掃過門市現場的 QR code
  const { token } = await getJson<{ token: string }>(
    storeAdmin,
    `${waitlistUrl(slug)}/qr-token`,
  );
  const scanned = await storeAdmin.get(
    `${waitlistUrl(slug)}/qr?${new URLSearchParams({ token })}`,
    { maxRedirects: 0 },
  );
  expect(scanned.status()).toBe(303);

  const response = await storeAdmin.post(ticketsUrl(slug), {
    data: {
      name,
      partySize,
      phoneNumber: newPhone().replace(/^0/, "+886"),
    },
  });
  expect(response.ok(), await response.text()).toBe(true);

  return (await response.json()) as Ticket;
};
