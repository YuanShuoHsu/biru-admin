import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect as redirectToStorefront } from "next/navigation";

import AuthTwoFactor from ".";

import { query } from "@/constants/query";
import {
  DEFAULT_AUTHENTICATED_ROUTE,
  NO_ADMIN_ACCESS_ROUTE,
} from "@/constants/route";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import { hasTwoFactorSession } from "@/utils/auth";
import { settle } from "@/utils/fetcher";
import { getHref, toLocalPath } from "@/utils/href";
import { getAdminAccess } from "@/utils/session";
import { twoFactorSettingsHref } from "@/utils/storefront";

interface AuthTwoFactorPageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ methods?: string; redirectTo?: string }>;
}

export const generateMetadata = async ({
  params,
}: AuthTwoFactorPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tAuth = await getTranslations({ locale, namespace: "auth" });

  return { title: tAuth("twoFactor.label") };
};

const AuthTwoFactorPage = async ({
  params,
  searchParams,
}: AuthTwoFactorPageProps) => {
  const [{ locale }, { methods, redirectTo }] = await Promise.all([
    params,
    searchParams,
  ]);

  const twoFactorMethods =
    typeof methods === "string" ? methods.split(",") : [];
  const safeRedirectTo = toLocalPath(redirectTo);

  const { data } = await settle(getAdminAccess());
  const session = data?.session;

  if (session && !data.canAccessAdmin)
    redirect({
      href: getHref(NO_ADMIN_ACCESS_ROUTE, {
        [query.redirectTo]: safeRedirectTo,
      }),
      locale,
    });

  if (session && hasTwoFactorSession(session))
    redirect({ href: safeRedirectTo ?? DEFAULT_AUTHENTICATED_ROUTE, locale });

  if (session && !session.user.twoFactorEnabled)
    redirectToStorefront(twoFactorSettingsHref(locale));

  return (
    <AuthTwoFactor
      methods={twoFactorMethods}
      redirectTo={safeRedirectTo}
      signedIn={!!session}
    />
  );
};

export default AuthTwoFactorPage;
