"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState, useSyncExternalStore } from "react";
import useSWR from "swr";

import { STANDALONE_MEDIA_QUERY } from "@/constants/displayMode";

import { useSession } from "@/hooks/useSession";

import { usePathname } from "@/i18n/navigation";

import { authClient } from "@/lib/auth-client";

import { AddBoxOutlined, Close, IosShare } from "@mui/icons-material";
import { Alert, Button, IconButton, Snackbar } from "@mui/material";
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

  [STANDALONE_MEDIA_QUERY]: {
    bottom: theme.spacing(10),
  },
}));

const StyledButton = styled(Button)({
  whiteSpace: "nowrap",
});

const InlineIcon = styled("span")({
  display: "inline-flex",
  verticalAlign: "text-bottom",
});

const DISMISSED_STATUS_KEY = "pushNotificationsDismissed";

const readDismissedStatus = () => {
  try {
    return sessionStorage.getItem(DISMISSED_STATUS_KEY);
  } catch {
    return null;
  }
};

const PushNotifications = () => {
  const locale = useLocale();

  const tDialog = useTranslations("dialog");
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

  const [dismissedStatus, setDismissedStatus] = useState(readDismissedStatus);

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
    permission === dismissedStatus ||
    (permission === "granted" && !error)
  )
    return null;

  const handleClose = () => {
    setDismissedStatus(permission);

    try {
      sessionStorage.setItem(DISMISSED_STATUS_KEY, permission);
    } catch {}
  };

  // https://mui.com/material-ui/react-snackbar/#use-with-alerts
  return (
    <StyledSnackbar
      anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      open
    >
      <Alert
        action={
          <>
            {permission === "default" && (
              <StyledButton
                color="inherit"
                onClick={requestNotificationPermission}
                size="small"
              >
                {tPushNotifications("enable")}
              </StyledButton>
            )}
            {permission === "granted" && (
              <StyledButton
                color="inherit"
                loading={isValidating}
                onClick={() => mutate()}
                size="small"
              >
                {tPushNotifications("retry")}
              </StyledButton>
            )}
            <IconButton
              aria-label={tDialog("close")}
              color="inherit"
              onClick={handleClose}
              size="small"
            >
              <Close fontSize="small" />
            </IconButton>
          </>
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
