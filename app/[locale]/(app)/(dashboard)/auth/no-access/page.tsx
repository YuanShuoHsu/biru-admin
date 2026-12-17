import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import AuthNoAccess from ".";

import { DEFAULT_AUTHENTICATED_ROUTE } from "@/constants/route";

import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

import { settle } from "@/utils/fetcher";
import { toLocalPath } from "@/utils/href";
import { getAdminAccess, getSession } from "@/utils/session";

interface AuthNoAccessPageProps {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{ redirectTo?: string }>;
}

export const generateMetadata = async ({
  params,
}: AuthNoAccessPageProps): Promise<Metadata> => {
  const { locale } = await params;
  const tAuth = await getTranslations({ locale, namespace: "auth" });

  return { title: tAuth("noAccess.label") };
};

const AuthNoAccessPage = async ({
  params,
  searchParams,
}: AuthNoAccessPageProps) => {
  const [{ locale }, { redirectTo }] = await Promise.all([
    params,
    searchParams,
  ]);

  const safeRedirectTo = toLocalPath(redirectTo);

  const [session, access] = await Promise.all([
    getSession(),
    settle(getAdminAccess()),
  ]);

  if (!session) return redirect({ href: "/auth/sign-in", locale });

  if (access.data?.canAccessAdmin)
    return redirect({
      href: safeRedirectTo ?? DEFAULT_AUTHENTICATED_ROUTE,
      locale,
    });

  return (
    <AuthNoAccess email={session.user.email} redirectTo={safeRedirectTo} />
  );
};

export default AuthNoAccessPage;
