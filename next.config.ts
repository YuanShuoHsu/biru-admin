// https://next-intl.dev/docs/getting-started/app-router

import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  experimental: {
    agentUpgrade: "security",
  },
  partialPrefetching: true,
  // https://nextjs.org/docs/app/api-reference/config/next-config-js/typescript
  // e2e 的 build 不重做型別檢查，CI 的 check 已經跑過 tsc
  typescript: {
    ignoreBuildErrors: process.env.SKIP_TYPE_CHECK === "true",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // https://nextjs.org/docs/app/guides/progressive-web-apps#8-securing-your-application
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      {
        source: "/_next/static/service-worker/sw.js",
        headers: [
          {
            key: "Content-Security-Policy",
            value: "default-src 'self'; script-src 'self'",
          },
        ],
      },
    ];
  },
  // 通知信和推播裡的舊網址要能打開
  // https://nextjs.org/docs/app/api-reference/config/next-config-js/redirects
  async redirects() {
    return [
      {
        source: "/:locale/attendance/mine/:page(availability|open-shifts)",
        destination: "/:locale/attendance/mine/shifts",
        permanent: false,
      },
      {
        source:
          "/:locale/attendance/mine/:page(annual-leave-notices|children|leave|leave-cases|parental-returns)",
        destination: "/:locale/attendance/mine/requests",
        permanent: false,
      },
      {
        source: "/:locale/attendance/mine/withholding",
        destination: "/:locale/attendance/mine/payslips",
        permanent: false,
      },
      {
        source:
          "/:locale/attendance/:page(schedule/reviews|schedule/holiday-substitutes|leave/parental-returns)",
        destination: "/:locale/attendance/pending",
        permanent: false,
      },
      {
        source: "/:locale/attendance/schedule/staffing",
        destination: "/:locale/attendance/schedule/calendar",
        permanent: false,
      },
      {
        source: "/:locale/attendance/schedule/reviews/:path+",
        destination: "/:locale/attendance/pending/requests/:path+",
        permanent: false,
      },
      {
        source: "/:locale/attendance/schedule/holiday-substitutes/:path+",
        destination: "/:locale/attendance/pending/holiday-substitutes/:path+",
        permanent: false,
      },
      {
        source: "/:locale/attendance/leave/parental-returns/:path+",
        destination: "/:locale/attendance/pending/parental-returns/:path+",
        permanent: false,
      },
      {
        source: "/:locale/attendance/payroll/statements/:id/audit-logs",
        destination:
          "/:locale/attendance/payroll/statements/records/:id/audit-logs",
        permanent: false,
      },
    ];
  },
  // https://nextjs.org/docs/app/api-reference/components/image#remotepatterns
  images: {
    remotePatterns: process.env.S3_PUBLIC_URL
      ? [new URL(`${process.env.S3_PUBLIC_URL.replace(/\/+$/, "")}/**`)]
      : [],
  },
};

const withNextIntl = createNextIntlPlugin();

// https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/
export default withSentryConfig(withNextIntl(nextConfig), {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  // 沒設 token 時 build 照常，只是不上傳 source map
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: !process.env.CI,
  widenClientFileUpload: true,
});
