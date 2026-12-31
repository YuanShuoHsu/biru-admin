// https://next-intl.dev/docs/getting-started/app-router

import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const originOf = (url?: string) => (url ? [new URL(url).origin] : []);

const API_ORIGINS = originOf(process.env.NEXT_PUBLIC_NEST_URL);
const STORAGE_ORIGINS = originOf(process.env.S3_PUBLIC_URL);

// 套件在 web worker 裡從這個網址載入自己，升級套件時要一起改版本
const IMAGE_COMPRESSION_WORKER_URL =
  "https://cdn.jsdelivr.net/npm/browser-image-compression@2.0.2/dist/browser-image-compression.js";

// 發票列印頁的條碼與 QR code 由這裡的程式畫出來
const INVOICE_PRINT_SCRIPTS = [
  "https://vendor.ecpay.com.tw/Scripts/",
  "https://vendor-stage.ecpay.com.tw/Scripts/",
];

// https://nextjs.org/docs/app/guides/content-security-policy#without-nonces
const CONTENT_SECURITY_POLICY = {
  "default-src": ["'self'"],
  "script-src": [
    "'self'",
    "'unsafe-inline'",
    "'wasm-unsafe-eval'",
    ...(process.env.NODE_ENV === "development" ? ["'unsafe-eval'"] : []),
    IMAGE_COMPRESSION_WORKER_URL,
    ...INVOICE_PRINT_SCRIPTS,
  ],
  "style-src": ["'self'", "'unsafe-inline'", "https://*.ecpay.com.tw"],
  "img-src": [
    "'self'",
    "blob:",
    "data:",
    ...STORAGE_ORIGINS,
    "https://*.googleusercontent.com",
    "https://*.ecpay.com.tw",
  ],
  "font-src": ["'self'", "https://*.ecpay.com.tw"],
  "media-src": ["'self'", "blob:", ...STORAGE_ORIGINS],
  "connect-src": [
    "'self'",
    "blob:",
    "data:",
    ...API_ORIGINS,
    ...API_ORIGINS.map((origin) => origin.replace(/^http/, "ws")),
    ...STORAGE_ORIGINS,
    // https://supabase.com/docs/guides/storage/s3/authentication
    // 影片與 3D 模型由瀏覽器直接上傳到 S3 端點，網域與公開網址不同
    ...STORAGE_ORIGINS.map((origin) =>
      origin.replace(/\.supabase\.co$/, ".storage.supabase.co"),
    ),
    ...originOf(process.env.NEXT_PUBLIC_SENTRY_DSN),
  ],
  "frame-src": ["https://www.google.com"],
  "worker-src": ["'self'", "blob:"],
  "form-action": ["'self'"],
};

const ENFORCED_POLICY = {
  // 列印發票的 srcdoc iframe 會繼承這份政策，它的 <base> 指向綠界
  "base-uri": ["'self'", "https://*.ecpay.com.tw"],
  "frame-ancestors": ["'none'"],
  "object-src": ["'none'"],
};

const toPolicy = (directives: Record<string, string[]>) =>
  Object.entries(directives)
    .map(([name, sources]) => [name, ...sources].join(" "))
    .join("; ");

const CONTENT_SECURITY_POLICY_HEADERS =
  process.env.CSP_ENFORCE === "true"
    ? [
        {
          key: "Content-Security-Policy",
          value: toPolicy({ ...CONTENT_SECURITY_POLICY, ...ENFORCED_POLICY }),
        },
      ]
    : [
        { key: "Content-Security-Policy", value: toPolicy(ENFORCED_POLICY) },
        {
          key: "Content-Security-Policy-Report-Only",
          value: toPolicy(CONTENT_SECURITY_POLICY),
        },
      ];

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
          {
            key: "Permissions-Policy",
            value:
              "camera=(), geolocation=(self), microphone=(), browsing-topics=()",
          },
          ...CONTENT_SECURITY_POLICY_HEADERS,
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
        source: "/:locale/company/:page(privacy|terms)",
        destination: `${process.env.NEXT_PUBLIC_NEXT_URL}/:locale/company/:page`,
        permanent: false,
      },
      // 每日摘要信與通知的連結是 /dashboard，帶期間的要開營運數據
      {
        source: "/:locale/dashboard",
        has: [{ type: "query", key: "range" }],
        destination: "/:locale/dashboard/stats",
        permanent: false,
      },
      {
        source: "/:locale/dashboard",
        destination: "/:locale/dashboard/today",
        permanent: false,
      },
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
