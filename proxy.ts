// https://github.com/vercel/next.js/tree/canary/examples/i18n-routing
// https://nextjs.org/docs/app/building-your-application/routing/internationalization
// https://nextjs.org/docs/app/api-reference/file-conventions/proxy

// https://next-intl.dev/docs/getting-started/app-router
// https://next-intl.dev/docs/routing/middleware

import { getSessionCookie } from "better-auth/cookies";
import createMiddleware from "next-intl/middleware";
import { NextRequest, NextResponse } from "next/server";

import { query } from "./constants/query";
import {
  DEFAULT_AUTHENTICATED_ROUTE,
  REDIRECT_TO_HEADER,
} from "./constants/route";

import { routing } from "./i18n/routing";

const handleI18nRouting = createMiddleware(routing);

export const proxy = (request: NextRequest) => {
  const { pathname } = request.nextUrl;

  const locale = routing.locales.find(
    (locale) => pathname.startsWith(`/${locale}/`) || pathname === `/${locale}`,
  );

  if (!locale) return handleI18nRouting(request);

  const isMaintenanceMode = process.env.NEXT_PUBLIC_MAINTENANCE === "true";
  const isMaintenancePath = pathname === `/${locale}/maintenance`;

  if (isMaintenanceMode) {
    if (isMaintenancePath) return handleI18nRouting(request);

    return NextResponse.redirect(
      new URL(`/${locale}/maintenance`, request.url),
    );
  }

  if (isMaintenancePath)
    return NextResponse.redirect(new URL(`/${locale}`, request.url));

  const isRootPage = pathname === `/${locale}`;
  const isAuthPage = pathname.startsWith(`/${locale}/auth/`);
  const isCompanyPage = pathname.startsWith(`/${locale}/company`);
  const isPublicPage = isAuthPage || isCompanyPage;

  const redirectTo =
    pathname.slice(`/${locale}`.length) + request.nextUrl.search;

  // https://nextjs.org/docs/app/guides/authentication#optimistic-checks-with-proxy-optional
  // https://www.better-auth.com/docs/integrations/next
  const hasSessionCookie = !!getSessionCookie(request, {
    cookiePrefix: process.env.COOKIE_PREFIX || undefined,
  });

  if (!hasSessionCookie && !isPublicPage) {
    const url = new URL(`/${locale}/auth/sign-in`, request.url);
    if (redirectTo) url.searchParams.set(query.redirectTo, redirectTo);

    return NextResponse.redirect(url);
  }

  if (hasSessionCookie && isRootPage) {
    return NextResponse.redirect(
      new URL(`/${locale}${DEFAULT_AUTHENTICATED_ROUTE}`, request.url),
    );
  }

  // https://nextjs.org/docs/app/api-reference/file-conventions/proxy#setting-headers
  const headers = new Headers(request.headers);
  headers.delete(REDIRECT_TO_HEADER);
  if (!isPublicPage) headers.set(REDIRECT_TO_HEADER, redirectTo);

  return handleI18nRouting(new NextRequest(request, { headers }));
};

export const config = {
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
