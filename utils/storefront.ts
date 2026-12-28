import { query } from "@/constants/query";
import { TWO_FACTOR_ROUTE } from "@/constants/route";

import type { FetchError } from "@/utils/fetcher";
import { getHref } from "@/utils/href";

const TWO_FACTOR_REQUIRED_CODES = new Set([
  "twoFactorRequired",
  "TWO_FACTOR_REQUIRED",
]);

const TWO_FACTOR_SETTINGS_HREF = getHref("/auth/settings", {
  reason: "twoFactorRequired",
});

export const storefrontHref = (locale: string, href: string) =>
  `${process.env.NEXT_PUBLIC_NEXT_URL}/${locale}${href}`;

export const isTwoFactorRequired = (error: FetchError) =>
  error.status === 403 && TWO_FACTOR_REQUIRED_CODES.has(error.info?.code ?? "");

export const twoFactorSettingsHref = (locale: string) =>
  storefrontHref(locale, TWO_FACTOR_SETTINGS_HREF);

export const assignTwoFactor = () => {
  const { origin, pathname, search } = window.location;
  const localePrefix = `/${document.documentElement.lang}`;

  // 抽屜等共用元件在登入相關的頁面也會打 API，再導向會讓兩步驟驗證頁一直重新載入
  if (pathname.startsWith(`${localePrefix}/auth/`)) return;

  const url = new URL(`${localePrefix}${TWO_FACTOR_ROUTE}`, origin);
  url.searchParams.set(
    query.redirectTo,
    pathname.slice(localePrefix.length) + search,
  );

  window.location.assign(url);
};
