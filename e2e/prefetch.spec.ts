import { expect, test } from "@playwright/test";

import { storageStateOf } from "./auth";

test.use({ storageState: storageStateOf("OWNER") });

for (const path of ["/coupons", "/reports"])
  test(`does not keep prefetching the same link on ${path}`, async ({
    page,
  }) => {
    const counts = new Map<string, number>();
    page.on("request", (request) => {
      const url = request.url();
      if (url.includes("_rsc=")) counts.set(url, (counts.get(url) ?? 0) + 1);
    });

    await page.goto(`/en${path}`);
    await page.waitForURL(/[?&]organization=/);
    await expect.poll(() => counts.size).toBeGreaterThan(10);
    await page.waitForTimeout(2_000);

    expect(Math.max(...counts.values())).toBeLessThanOrEqual(2);
  });
