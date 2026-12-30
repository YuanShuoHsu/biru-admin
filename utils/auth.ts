import { UAParser } from "ua-parser-js";

import { LocaleEnum } from "@/enums/Locale";

import type { Locale } from "@/i18n/routing";

import type { Session } from "@/types/auth";

export const formatUserAgent = (userAgent?: string | null): string => {
  if (!userAgent) return "";

  const {
    browser: { name: browserName },
    os: { name: osName },
  } = new UAParser(userAgent).getResult();

  return [browserName, osName].filter(Boolean).join(" · ");
};

export const isActiveSession = ({ expiresAt }: { expiresAt: Date | string }) =>
  new Date(expiresAt) > new Date();

const TWO_FACTOR_LOGIN_METHODS = ["twoFactor", "trustedDevice", "passkey"];

// 與 biru-api src/auth/login-method.ts 的 hasTwoFactorSession 一致，不一致會在兩步驟驗證頁和後台之間來回導向
export const hasTwoFactorSession = ({
  session: { impersonatedBy, loginMethod },
  user: { twoFactorEnabled },
}: Session) =>
  (!!impersonatedBy || !!twoFactorEnabled) &&
  !!loginMethod &&
  TWO_FACTOR_LOGIN_METHODS.includes(loginMethod);

export const formatFullName = (
  locale: Locale,
  firstName: string | null,
  lastName?: string | null,
) => {
  const isEnLocale = locale === LocaleEnum.En;

  return (isEnLocale ? [firstName, lastName] : [lastName, firstName])
    .filter(Boolean)
    .join(isEnLocale ? " " : "");
};

export const getDisplayName = (user?: Session["user"] | null) => {
  if (!user) return "";

  const name = formatFullName(user.lang, user.firstName, user.lastName);

  return name || user.email || "";
};
