"use client";

import { useTranslations } from "next-intl";

import { useLogoutNavItem, useStorefrontNavItem } from "@/hooks/useAuth";
import { useReferralOffer } from "@/hooks/useReferralOffer";
import { useRoutes } from "@/hooks/useRoutes";

import DividerSlot from "@/components/TemporaryDrawer/NestedList/DividerSlot";

import { PersonAdd } from "@mui/icons-material";

import type { NavItem } from "@/types/navItem";

export const useAccountNavItems = (): NavItem[] => {
  const storefrontNavItem = useStorefrontNavItem();

  const referralOffer = useReferralOffer();

  const addAccountItem = useAddAccountNavItem();
  const logoutItem = useLogoutNavItem();

  return [
    storefrontNavItem("/auth/member-barcode"),
    storefrontNavItem("/auth/member-tier"),
    storefrontNavItem("/auth/orders"),
    storefrontNavItem("/auth/coupons"),
    storefrontNavItem("/auth/prepaid-tickets"),
    storefrontNavItem("/auth/points"),
    ...(referralOffer ? [storefrontNavItem("/auth/referral")] : []),
    storefrontNavItem("/game"),
    { slot: DividerSlot },
    storefrontNavItem("/auth/settings"),
    logoutItem,
    { slot: DividerSlot },
    addAccountItem,
  ];
};

export const useAddAccountNavItem = (): NavItem => {
  const tAuth = useTranslations("auth");

  const navItem = useRoutes();

  return {
    ...navItem("/auth/sign-in"),
    icon: PersonAdd,
    label: tAuth("addAccount.label"),
  };
};
