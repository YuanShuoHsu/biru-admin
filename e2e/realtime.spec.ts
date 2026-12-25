import { test } from "@playwright/test";

import { signIn } from "./auth";
import { joinsMenuSocket } from "./pages";

test("receives live store updates right after signing in without a reload", async ({
  page,
}) => {
  const joined = joinsMenuSocket(page);

  await signIn(page, "OWNER");
  await page.waitForURL(/\/en\/dashboard/);

  await joined();
});
