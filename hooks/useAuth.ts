"use client";

import { useLocale, useTranslations } from "next-intl";

import { useLogout } from "@/hooks/useLogout";
import { useRoutes } from "@/hooks/useRoutes";

import { Logout } from "@mui/icons-material";

import type { NavItem } from "@/types/navItem";

import { storefrontHref } from "@/utils/storefront";

export const useStorefrontHref = () => {
  const locale = useLocale();

  return (href: string) => storefrontHref(locale, href);
};

export const useStorefrontNavItem = () => {
  const navItem = useRoutes();
  const toStorefrontHref = useStorefrontHref();

  return (path: string): NavItem => {
    const item = navItem(path);

    return { ...item, to: item.to && toStorefrontHref(item.to) };
  };
};

export const useAuthNavItems = (): NavItem[] => {
  const navItem = useRoutes();
  const toStorefrontHref = useStorefrontHref();

  return [
    navItem("/auth/sign-in"),
    { ...navItem("/auth/sign-up"), to: toStorefrontHref("/auth/sign-up") },
  ];
};

export const useLogoutNavItem = (): NavItem => {
  const tAuth = useTranslations("auth");
  const { handleLogoutDialog } = useLogout();

  return {
    icon: Logout,
    label: tAuth("signOut.label"),
    onClick: handleLogoutDialog,
  };
};
