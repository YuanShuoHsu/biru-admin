"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import HintCard from "@/components/HintCard";
import { SwipeFromEdge } from "@/components/HintCard/icons";
import HintSnackbar from "@/components/HintSnackbar";

import { usePathname } from "@/i18n/navigation";

import { styled } from "@mui/material/styles";

import { isIOS, isStandalone } from "@/utils/device";
import { canGoBack } from "@/utils/navigationHistory";
import { getSwipeBackHintKey } from "@/utils/swipeBackHint";

const SHOW_DELAY_MS = 1_000;
const EXCLUDED_PATHNAMES = /^\/(company\/(privacy|terms)|tablet)$|\/complete$/;

const isDismissed = (key: string) => {
  try {
    return localStorage.getItem(key) !== null;
  } catch {
    return true;
  }
};

const StyledSnackbar = styled(HintSnackbar)({
  "body:has([data-bottom-notice]) &&": {
    display: "none",
  },
});

interface SwipeBackHintProps {
  userId?: string;
}

const SwipeBackHint = ({ userId }: SwipeBackHintProps) => {
  const dismissedKey = getSwipeBackHintKey(userId);

  const [isShown, setIsShown] = useState(false);

  const pathname = usePathname();
  const isExcluded = EXCLUDED_PATHNAMES.test(pathname);

  const tSwipeBack = useTranslations("appBar.swipeBack");

  const handleClose = () => {
    try {
      localStorage.setItem(dismissedKey, "true");
    } catch {}
    setIsShown(false);
  };

  useEffect(() => {
    if (isShown || !isIOS() || !isStandalone() || isDismissed(dismissedKey))
      return;

    const timer = setTimeout(() => {
      if (canGoBack()) setIsShown(true);
    }, SHOW_DELAY_MS);

    return () => clearTimeout(timer);
  }, [dismissedKey, isShown, pathname]);

  const open = isShown && !isExcluded;

  return (
    <StyledSnackbar open={open}>
      <HintCard
        icon={<SwipeFromEdge />}
        onClose={handleClose}
        title={tSwipeBack("title")}
      >
        {tSwipeBack("description")}
      </HintCard>
    </StyledSnackbar>
  );
};

export default SwipeBackHint;
