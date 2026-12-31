"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState, useSyncExternalStore } from "react";
import useSWR from "swr";

import HintCard, { HintInlineIcon } from "@/components/HintCard";
import { AddToPhone } from "@/components/HintCard/icons";

import { useSession } from "@/hooks/useSession";

import { usePathname } from "@/i18n/navigation";

import { authClient } from "@/lib/auth-client";

import { Close, IosShare } from "@mui/icons-material";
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
  bottom: theme.spacing(2),
  marginTop: "auto",
  alignSelf: "center",

  [theme.breakpoints.down("sm")]: {
    left: 0,
    right: 0,
    alignSelf: "stretch",
  },

  [theme.breakpoints.up("sm")]: {
    left: "auto",
    transform: "none",
  },
}));

const StyledButton = styled(Button)({
  whiteSpace: "nowrap",
});

const DISMISSED_STATUS_KEY = "pushNotificationsDismissed";
const INSTALL_DISMISSED_KEY = "installPromptDismissed";

// 櫃檯多位員工共用一台裝置，關掉的紀錄要分開，否則後面的人看不到
const readDismissedStatus = (userId: string) => {
  try {
    return localStorage.getItem(`${INSTALL_DISMISSED_KEY}:${userId}`)
      ? "install"
      : sessionStorage.getItem(`${DISMISSED_STATUS_KEY}:${userId}`);
  } catch {
    return null;
  }
};

interface UserPushNotificationsProps {
  userId: string;
}

const UserPushNotifications = ({ userId }: UserPushNotificationsProps) => {
  const locale = useLocale();

  const tDialog = useTranslations("dialog");
  const tPushNotifications = useTranslations("pushNotifications");

  const permission = useSyncExternalStore(
    subscribeNotificationPermission,
    getNotificationPermission,
    getServerNotificationPermission,
  );

  const [dismissedStatus, setDismissedStatus] = useState(() =>
    readDismissedStatus(userId),
  );

  const { error, isValidating, mutate } = useSWR(
    permission === "granted" ? ["push-subscription", userId, locale] : null,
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
    permission === "unsupported" ||
    permission === dismissedStatus ||
    (permission === "granted" && !error)
  )
    return null;

  const handleClose = () => {
    setDismissedStatus(permission);

    try {
      if (permission === "install")
        localStorage.setItem(`${INSTALL_DISMISSED_KEY}:${userId}`, "true");
      else
        sessionStorage.setItem(`${DISMISSED_STATUS_KEY}:${userId}`, permission);
    } catch {}
  };

  if (permission === "install")
    return (
      <StyledSnackbar
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
        open
      >
        <HintCard
          icon={<AddToPhone />}
          onClose={handleClose}
          title={tPushNotifications("install.title")}
        >
          {tPushNotifications.rich("install.description", {
            share: () => (
              <HintInlineIcon>
                <IosShare fontSize="small" />
              </HintInlineIcon>
            ),
          })}
        </HintCard>
      </StyledSnackbar>
    );

  // https://mui.com/material-ui/react-snackbar/#use-with-alerts
  return (
    <StyledSnackbar
      data-bottom-notice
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
        {tPushNotifications(`status.${permission}`)}
      </Alert>
    </StyledSnackbar>
  );
};

const PushNotifications = () => {
  const pathname = usePathname();
  const isPublicPage =
    pathname.startsWith("/auth/") || pathname.startsWith("/company");

  const session = useSession();

  // 模擬登入時訂閱，會把這台裝置改綁到被模擬的帳號
  if (!session || isPublicPage || session.session.impersonatedBy) return null;

  return (
    <UserPushNotifications key={session.user.id} userId={session.user.id} />
  );
};

export default PushNotifications;
