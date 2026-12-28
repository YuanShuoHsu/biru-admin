"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { enqueueSnackbar } from "notistack";
import { useEffect, useState } from "react";

import { query } from "@/constants/query";
import {
  DEFAULT_AUTHENTICATED_ROUTE,
  TWO_FACTOR_ROUTE,
} from "@/constants/route";

import { usePathname } from "@/i18n/navigation";

import { authClient } from "@/lib/auth-client";

import { Button } from "@mui/material";

import GoogleIcon from "@/components/GoogleIcon";

import { getHref } from "@/utils/href";

type GoogleAction = "signIn" | "signUp";

interface GoogleButtonProps {
  action: GoogleAction;
  redirectTo?: string;
}

const GoogleButton = ({ action, redirectTo }: GoogleButtonProps) => {
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) setLoading(false);
    };

    window.addEventListener("pageshow", handlePageShow);

    return () => window.removeEventListener("pageshow", handlePageShow);
  }, []);

  const locale = useLocale();

  const pathname = usePathname();

  const searchParams = useSearchParams();

  const tAuth = useTranslations("auth");
  const label = tAuth(`google.${action}`);

  const callbackURL = new URL(
    `/${locale}${getHref(TWO_FACTOR_ROUTE, {
      [query.redirectTo]: redirectTo || DEFAULT_AUTHENTICATED_ROUTE,
    })}`,
    process.env.NEXT_PUBLIC_ADMIN_URL,
  ).toString();

  // 登入失敗時還沒有 session，轉去登入後的頁面會被導回登入頁，錯誤參數就被包進 redirectTo 而丟失
  const errorURL = new URL(
    `/${locale}${pathname}?${searchParams.toString()}`,
    process.env.NEXT_PUBLIC_ADMIN_URL,
  );
  errorURL.searchParams.set(query.oauth, "google");
  const errorCallbackURL = errorURL.toString();

  const handleClick = async () => {
    await authClient.signIn.social(
      {
        provider: "google",
        callbackURL,
        errorCallbackURL,
      },
      {
        onError: ({ error: { message } }) => {
          enqueueSnackbar(message, {
            variant: "error",
          });

          setLoading(false);
        },
        onRequest: () => setLoading(true),
      },
    );
  };

  return (
    <Button
      aria-label={label}
      fullWidth
      loading={loading}
      loadingPosition="end"
      onClick={handleClick}
      size="large"
      startIcon={<GoogleIcon />}
      variant="outlined"
    >
      {label}
    </Button>
  );
};

export default GoogleButton;
