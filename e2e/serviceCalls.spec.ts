import { expect } from "@playwright/test";

import { postAuth } from "./accounts";
import { API_URL, getJson } from "./catalogItems";
import { joinsMenuSocket } from "./pages";
import { json } from "./staff";
import { addDiningTables, test } from "./stores";

const TABLE_NUMBER = 3;

test("shows a guest's call without a reload until staff take it and finish", async ({
  page,
  playwright,
  store,
  storeAdmin,
}) => {
  const storeUrl = `${API_URL}/api/organizations/${store.slug}`;
  await json(
    await postAuth(storeAdmin, "organization/update", {
      data: { openingHours: "Mo-Su 00:00-00:00" },
      organizationId: store.id,
    }),
  );
  await addDiningTables(storeAdmin, store.slug, [TABLE_NUMBER]);
  const { token } = await getJson<{ token: string }>(
    storeAdmin,
    `${storeUrl}/dine-in-tables/${TABLE_NUMBER}/token`,
  );

  const joined = joinsMenuSocket(page);
  await page.goto(`/en/orders/board?organization=${store.slug}`);
  await joined();

  const guest = await playwright.request.newContext();
  const callsUrl = `${storeUrl}/service-calls/table`;
  await guest.get(
    `${storeUrl}/order-qr?${new URLSearchParams({
      mode: "dineIn",
      tableNumber: String(TABLE_NUMBER),
      tableToken: token,
    })}`,
    { maxRedirects: 0 },
  );
  await json(await guest.post(callsUrl, { data: { type: "cleaning" } }));

  const call = page.getByRole("alert").filter({ hasText: "Needs cleaning" });
  await expect(call).toContainText(String(TABLE_NUMBER));

  await call.getByRole("button", { name: "I'll go" }).click();
  await expect(call).toContainText("is on it");
  expect(await getJson(guest, callsUrl)).toMatchObject({
    calls: [{ status: "accepted", type: "cleaning" }],
  });

  await call.getByRole("button", { name: "Done" }).click();
  await expect(call).toHaveCount(0);
  await guest.dispose();
});
