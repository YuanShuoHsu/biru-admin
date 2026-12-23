import { expect, test } from "@playwright/test";

import { signIn } from "./auth";

test("receives live store updates right after signing in without a reload", async ({
  page,
}) => {
  const received: string[] = [];
  page.on("websocket", (socket) =>
    socket.on("framereceived", ({ payload }) => {
      received.push(String(payload));
    }),
  );
  page.on("response", async (response) => {
    if (response.url().includes("/socket.io/"))
      received.push(await response.text().catch(() => ""));
  });

  await signIn(page, "OWNER");
  await page.waitForURL(/\/en\/dashboard/);

  // https://socket.io/docs/v4/socket-io-protocol/#acknowledgement
  await expect
    .poll(() => received.some((frame) => /43\/menus,\d+\[true\]/.test(frame)))
    .toBe(true);
});
