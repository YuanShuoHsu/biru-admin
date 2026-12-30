// https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/

import * as Sentry from "@sentry/nextjs";
import { config } from "zod";

import { SENTRY_OPTIONS } from "@/constants/sentry";

import "@/lib/normalize-date-time-spaces";

// zod 會試著用 eval 加速，被內容安全政策擋下時每一頁都會回報違規
config({ jitless: true });

if (SENTRY_OPTIONS.dsn) {
  Sentry.init({
    ...SENTRY_OPTIONS,
    // https://docs.sentry.io/platforms/javascript/guides/nextjs/configuration/integrations/#removing-a-default-integration
    integrations: (integrations) =>
      integrations.filter(({ name }) => name !== "BrowserTracing"),
  });

  // https://developer.mozilla.org/en-US/docs/Web/API/Document/securitypolicyviolation_event
  const reportedViolations = new Set<string>();
  document.addEventListener(
    "securitypolicyviolation",
    ({ blockedURI, disposition, effectiveDirective, sourceFile }) => {
      // 網址的 query 可能帶訂單的 accessToken
      const [blocked] = blockedURI.split(/[?#]/);
      const message = `CSP ${effectiveDirective}: ${blocked}`;
      if (
        reportedViolations.has(message) ||
        /^[a-z-]+-extension\b/.test(sourceFile)
      )
        return;

      reportedViolations.add(message);
      Sentry.captureMessage(message, {
        level: "warning",
        tags: { "csp.disposition": disposition },
      });
    },
  );
}

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
