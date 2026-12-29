// https://developer.mozilla.org/en-US/docs/Web/API/Document/securitypolicyviolation_event

import { type Page, expect, test } from "@playwright/test";

import { storageStateOf } from "./auth";

test.use({ storageState: storageStateOf("OWNER") });

// 只回報與正式攔截兩種模式都會觸發這個事件
const collectViolations = async (page: Page) => {
  const violations: string[] = [];
  await page.exposeFunction("reportViolation", (violation: string) =>
    violations.push(violation),
  );
  await page.addInitScript(() =>
    document.addEventListener(
      "securitypolicyviolation",
      ({ blockedURI, effectiveDirective }) =>
        (
          window as unknown as { reportViolation: (violation: string) => void }
        ).reportViolation(`${effectiveDirective} ${blockedURI}`),
    ),
  );

  return violations;
};

test("opens the dashboard and order pages without breaking the content security policy", async ({
  page,
}) => {
  const violations = await collectViolations(page);

  for (const path of [
    "/en/dashboard?organization=e2e-store",
    "/en/orders/board?organization=e2e-store",
    "/en/orders/list?organization=e2e-store",
  ]) {
    await page.goto(path);
    await expect(page.getByRole("banner").first()).toBeVisible();
  }

  expect(violations).toEqual([]);
});

test("catches a script and a request to a site that is not listed", async ({
  page,
}) => {
  const violations = await collectViolations(page);
  await page.route("https://unlisted.example/**", (route) => route.abort());
  await page.goto("/en/dashboard?organization=e2e-store");

  await page.evaluate(() => {
    const script = document.createElement("script");
    script.src = "https://unlisted.example/script.js";
    document.head.append(script);
    void fetch("https://unlisted.example/collect").catch(() => undefined);
  });

  await expect
    .poll(() => violations)
    .toEqual(
      expect.arrayContaining([
        "script-src-elem https://unlisted.example/script.js",
        "connect-src https://unlisted.example/collect",
      ]),
    );
});

test("lets the invoice print page draw its barcodes", async ({ page }) => {
  const violations = await collectViolations(page);
  await page.route("https://vendor-stage.ecpay.com.tw/Scripts/**", (route) =>
    route.fulfill({
      body: 'parent.postMessage("drawn", "*")',
      contentType: "text/javascript",
    }),
  );
  await page.goto("/en/dashboard?organization=e2e-store");

  const message = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const frame = document.createElement("iframe");
        frame.sandbox.add("allow-modals", "allow-scripts");
        frame.srcdoc =
          '<base href="https://vendor-stage.ecpay.com.tw/" /><script src="/Scripts/Einvoice/qrcode.js"></script>';
        window.addEventListener("message", ({ data, source }) => {
          if (source === frame.contentWindow) resolve(data);
        });
        document.body.append(frame);
      }),
  );

  expect(message).toBe("drawn");
  expect(violations).toEqual([]);
});
