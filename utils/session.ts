import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { cache } from "react";
import { unstable_serialize } from "swr";

import { query } from "@/constants/query";
import {
  NO_ADMIN_ACCESS_ROUTE,
  REDIRECT_TO_HEADER,
  TWO_FACTOR_ROUTE,
} from "@/constants/route";

import { getPathname } from "@/i18n/navigation";

import { authClient } from "@/lib/auth-client";

import type { Menu } from "@/types/menus";

import { hasTwoFactorSession } from "@/utils/auth";
import { clientIpHeaders } from "@/utils/clientIp";
import { toFetchError } from "@/utils/errors";
import { fetcher, redirectIfTwoFactorRequired, settle } from "@/utils/fetcher";
import { getHref } from "@/utils/href";
import {
  activeMemberRoleKey,
  resolveDefaultOrganizationSlug,
} from "@/utils/organizations";
import { twoFactorSettingsHref } from "@/utils/storefront";

const fetchSession = cache(async () => {
  const cookieStore = await cookies();

  const { data, error } = await authClient.getSession({
    fetchOptions: {
      headers: {
        cookie: cookieStore.toString(),
        ...(await clientIpHeaders()),
      },
    },
  });
  if (error) throw toFetchError(error);

  return data;
});

const fetchOrganizations = cache(async () => {
  const cookieStore = await cookies();

  const { data, error } = await authClient.organization.list({
    fetchOptions: {
      headers: {
        cookie: cookieStore.toString(),
        ...(await clientIpHeaders()),
      },
    },
  });
  if (error?.status === 401) return [];
  if (error) throw toFetchError(error);

  return data;
});

export const getAdminAccess = cache(async () => {
  const [session, organizations] = await Promise.all([
    fetchSession(),
    fetchOrganizations(),
  ]);

  return {
    session,
    canAccessAdmin:
      !!session && (session.user.role === "admin" || organizations.length > 0),
  };
});

export const getAdminAccessRedirect = cache(async () => {
  const redirectTo = (await headers()).get(REDIRECT_TO_HEADER);
  if (redirectTo === null) return;

  // 查不到時交給頁面顯示錯誤，不要誤判成沒有權限
  const { data } = await settle(getAdminAccess());
  if (!data) return;

  const { canAccessAdmin, session } = data;
  if (canAccessAdmin && session && hasTwoFactorSession(session)) return;

  const locale = await getLocale();

  if (canAccessAdmin && session && !session.user.twoFactorEnabled)
    return twoFactorSettingsHref(locale);

  const pathname = !session
    ? "/auth/sign-in"
    : canAccessAdmin
      ? TWO_FACTOR_ROUTE
      : NO_ADMIN_ACCESS_ROUTE;

  return getPathname({
    href: getHref(pathname, { [query.redirectTo]: redirectTo }),
    locale,
  });
});

// https://nextjs.org/docs/app/guides/authentication#creating-a-data-access-layer-dal
export const verifyAdminAccess = cache(async () => {
  const href = await getAdminAccessRedirect();
  if (href) redirect(href);
});

export const getSession = cache(async () => {
  await verifyAdminAccess();

  return fetchSession();
});

export const listOrganizations = cache(async () => {
  await verifyAdminAccess();

  return fetchOrganizations();
});

export const getAdminOrganization = cache(
  async (
    organizationId: string | undefined,
    organizationSlug: string | undefined,
  ) => {
    const organization = (await listOrganizations()).find(
      ({ id }) => id === organizationId,
    );

    return !organizationSlug || organizationSlug === organization?.slug
      ? organization
      : undefined;
  },
);

export const getDefaultOrganizationSlug = cache(async () => {
  const [session, organizations] = await Promise.all([
    getSession(),
    listOrganizations(),
  ]);

  return resolveDefaultOrganizationSlug(
    session?.session?.activeOrganizationId,
    organizations,
  );
});

export const getFullOrganization = cache(async (organizationSlug: string) => {
  await verifyAdminAccess();

  const cookieStore = await cookies();

  const { data, error } = await authClient.organization.getFullOrganization({
    query: { organizationSlug },
    fetchOptions: {
      headers: {
        cookie: cookieStore.toString(),
        ...(await clientIpHeaders()),
      },
    },
  });
  if (error) {
    const fetchError = toFetchError(error);
    await redirectIfTwoFactorRequired(fetchError);
    throw fetchError;
  }

  return data;
});

export const getResolvedAdminOrganization = cache(
  async (organizationSlug: string | undefined) => {
    const [organizations, session] = await Promise.all([
      listOrganizations(),
      getSession(),
    ]);

    const resolvedSlug =
      organizationSlug ||
      resolveDefaultOrganizationSlug(
        session?.session?.activeOrganizationId,
        organizations,
      );

    return organizations.find(({ slug }) => slug === resolvedSlug);
  },
);

export const getMemberRole = cache(async (organizationId: string) => {
  await verifyAdminAccess();

  const cookieStore = await cookies();

  const { data, error } = await authClient.organization.getActiveMemberRole({
    query: { organizationId },
    fetchOptions: {
      headers: {
        cookie: cookieStore.toString(),
        ...(await clientIpHeaders()),
      },
    },
  });
  if (error?.status === 400 || error?.status === 403) return null;
  if (error) throw toFetchError(error);

  return data.role;
});

export const getDefaultMemberRoleFallback = async () => {
  const organization = await getResolvedAdminOrganization(undefined);

  if (!organization) return {};

  return {
    [unstable_serialize([activeMemberRoleKey, organization.slug])]:
      await getMemberRole(organization.id),
  };
};

export const getResolvedAdminOrganizationMenu = cache(
  async (organizationSlug: string | undefined) => {
    const [organization, cookieStore] = await Promise.all([
      getResolvedAdminOrganization(organizationSlug),
      cookies(),
    ]);

    if (!organization) return { organization: null, menu: null };

    const menus = await fetcher<Menu[]>(
      `/api/organizations/${organization.id}/menus`,
      { headers: { cookie: cookieStore.toString() } },
    );

    return { organization, menu: menus[0] };
  },
);

export const getAttendanceAccess = cache(
  async (organizationSlug: string | undefined) => {
    const organization = await getResolvedAdminOrganization(organizationSlug);

    if (!organization) return null;

    const memberRole = await getMemberRole(organization.id);

    if (!memberRole) return null;

    return { memberRole, organization };
  },
);
