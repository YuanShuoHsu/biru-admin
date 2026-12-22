"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";
import useSWR from "swr";

import { useSession } from "@/hooks/useSession";

import { usePathname } from "@/i18n/navigation";

import { authClient } from "@/lib/auth-client";

import { AddBoxOutlined, IosShare } from "@mui/icons-material";
import { Alert, Button, Snackbar } from "@mui/material";
import { styled } from "@mui/material/styles";

import { toFetchError } from "@/utils/errors";
import {
  getNotificationPermission,
  getServerNotificationPermission,
  requestNotificationPermission,
  subscribeNotificationPermission,
  subscribePush,
} from "@/utils/pushNotifications";

const StyledSnackbar = styled(Snackbar)(({ theme }) => ({
  // fixed 會一直蓋住頁尾的表格分頁；sticky 佔版面，捲到底就不蓋住內容
  position: "sticky",
  zIndex: theme.zIndex.appBar - 1,
  marginTop: "auto",
  alignSelf: "center",

  [theme.breakpoints.up("sm")]: {
    left: "auto",
    transform: "none",
  },
}));

const StyledButton = styled(Button)({
  whiteSpace: "nowrap",
});

const InlineIcon = styled("span")({
  display: "inline-flex",
  verticalAlign: "text-bottom",
});

const PushNotifications = () => {
  const locale = useLocale();
  const tPushNotifications = useTranslations("pushNotifications");

  const pathname = usePathname();
  const isPublicPage =
    pathname.startsWith("/auth/") || pathname.startsWith("/company");

  const session = useSession();
  // 模擬登入時訂閱，會把這台裝置改綁到被模擬的帳號
  const userId =
    isPublicPage || session?.session.impersonatedBy
      ? undefined
      : session?.user.id;

  const permission = useSyncExternalStore(
    subscribeNotificationPermission,
    getNotificationPermission,
    getServerNotificationPermission,
  );

  const { error, isValidating, mutate } = useSWR(
    userId && permission === "granted"
      ? ["push-subscription", userId, locale]
      : null,
    async () => {
      // 切換帳號或開始模擬登入時，全域 mutate 會用舊的 key 重跑，但 cookie 已經是另一個帳號
      const { data, error } = await authClient.getSession();
      if (error) throw toFetchError(error);
      if (!data || data.user.id !== userId || data.session.impersonatedBy)
        return;

      await subscribePush(locale);
    },
    { onError: () => {}, revalidateOnFocus: false },
  );

  if (
    !userId ||
    permission === "unsupported" ||
    (permission === "granted" && !error)
  )
    return null;

  // https://mui.com/material-ui/react-snackbar/#use-with-alerts
  return (
    <StyledSnackbar
      anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      open
    >
      <Alert
        action={
          permission === "default" ? (
            <StyledButton
              color="inherit"
              onClick={requestNotificationPermission}
              size="small"
            >
              {tPushNotifications("enable")}
            </StyledButton>
          ) : permission === "granted" ? (
            <StyledButton
              color="inherit"
              loading={isValidating}
              onClick={() => mutate()}
              size="small"
            >
              {tPushNotifications("retry")}
            </StyledButton>
          ) : undefined
        }
        severity="warning"
        variant="filled"
      >
        {tPushNotifications.rich(`status.${permission}`, {
          add: () => (
            <InlineIcon>
              <AddBoxOutlined fontSize="small" />
            </InlineIcon>
          ),
          share: () => (
            <InlineIcon>
              <IosShare fontSize="small" />
            </InlineIcon>
          ),
        })}
      </Alert>
    </StyledSnackbar>
  );
};

export default PushNotifications;
