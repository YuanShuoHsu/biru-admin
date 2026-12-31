"use client";

import { useTranslations } from "next-intl";
import { usePathname as useLocalizedPathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import HintCard from "@/components/HintCard";
import { SwipeFromEdge } from "@/components/HintCard/icons";

import { usePathname } from "@/i18n/navigation";

import { Snackbar, type SnackbarProps } from "@mui/material";
import { styled } from "@mui/material/styles";

import { isIOS, isStandalone } from "@/utils/device";
import { canGoBack } from "@/utils/navigationHistory";
import { getSwipeBackHintKey } from "@/utils/swipeBackHint";

const SETTLE_MS = 1_000;
const EXCLUDED_PATHNAMES = /^\/(company\/(privacy|terms)|tablet)$|\/complete$/;

const isDismissed = (key: string) => {
  try {
    return localStorage.getItem(key) !== null;
  } catch {
    return true;
  }
};

const isLoadedByTraversal = () => {
  const [entry] = performance.getEntriesByType("navigation");

  return (
    (entry as PerformanceNavigationTiming | undefined)?.type === "back_forward"
  );
};

const StyledSnackbar = styled(Snackbar)<SnackbarProps>(({ theme }) => ({
  "&&": {
    // 提示會一直留著，不能蓋住對話框底部的按鈕
    zIndex: theme.zIndex.appBar - 1,
  },

  "body:has([data-bottom-bar]) &&": {
    bottom: theme.spacing(11),
  },

  "body:has([data-bottom-notice]) &&": {
    display: "none",
  },
}));

const Spacer = styled("div")(({ theme }) => ({
  flexShrink: 0,
  height: theme.spacing(12),

  "body:has([data-bottom-bar], [data-bottom-notice]) &": {
    display: "none",
  },
}));

interface SwipeBackHintProps {
  userId?: string;
}

const SwipeBackHint = ({ userId }: SwipeBackHintProps) => {
  const dismissedKey = getSwipeBackHintKey(userId);

  const [isShown, setIsShown] = useState(false);
  const settledPathname = useRef<string | null>(null);

  const localizedPathname = useLocalizedPathname();
  const pathname = usePathname();
  const isExcluded = EXCLUDED_PATHNAMES.test(pathname);

  const tSwipeBack = useTranslations("appBar.swipeBack");

  const dismiss = useCallback(() => {
    try {
      localStorage.setItem(dismissedKey, "true");
    } catch {}
    setIsShown(false);
  }, [dismissedKey]);

  useEffect(() => {
    const timer = setTimeout(() => {
      settledPathname.current = isExcluded ? null : localizedPathname;
      if (
        isExcluded ||
        !isIOS() ||
        !isStandalone() ||
        isDismissed(dismissedKey)
      )
        return;

      if (isLoadedByTraversal()) dismiss();
      else if (canGoBack()) setIsShown(true);
    }, SETTLE_MS);

    return () => clearTimeout(timer);
  }, [dismiss, dismissedKey, isExcluded, localizedPathname]);

  useEffect(() => {
    if (!isIOS() || !isStandalone()) return;

    // Next.js 可能在這個監聽之前就換好頁，所以和停留過的頁面比；頁內目錄的錨點不算返回
    const handlePopState = () => {
      if (
        settledPathname.current &&
        window.location.pathname !== settledPathname.current
      )
        dismiss();
    };
    // 整頁換頁的返回不會觸發 popstate
    const handlePageShow = ({ persisted }: PageTransitionEvent) => {
      if (persisted) dismiss();
    };
    window.addEventListener("popstate", handlePopState);
    window.addEventListener("pageshow", handlePageShow);

    return () => {
      window.removeEventListener("popstate", handlePopState);
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, [dismiss]);

  const open = isShown && !isExcluded;

  // https://mui.com/material-ui/react-snackbar/#use-with-alerts
  return (
    <>
      {open && <Spacer data-bottom-hint />}
      <StyledSnackbar
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
        open={open}
      >
        <HintCard
          icon={<SwipeFromEdge />}
          onClose={dismiss}
          title={tSwipeBack("title")}
        >
          {tSwipeBack("description")}
        </HintCard>
      </StyledSnackbar>
    </>
  );
};

export default SwipeBackHint;
