"use client";

import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";

import { STANDALONE_MEDIA_QUERY } from "@/constants/displayMode";

import { useRouteSegments } from "@/hooks/useRoutes";

import { usePathname, useRouter } from "@/i18n/navigation";

import { ArrowBackIosNew, ArrowForwardIos } from "@mui/icons-material";
import { IconButton, Stack } from "@mui/material";
import { styled } from "@mui/material/styles";

import {
  getCanGoBack,
  getCanGoForward,
  getServerCanGo,
  subscribeHistory,
} from "@/utils/navigationHistory";

const StyledStack = styled(Stack)({
  display: "none",

  [STANDALONE_MEDIA_QUERY]: {
    display: "flex",
  },
});

const HistoryButtons = () => {
  const canGoBack = useSyncExternalStore(
    subscribeHistory,
    getCanGoBack,
    getServerCanGo,
  );
  const canGoForward = useSyncExternalStore(
    subscribeHistory,
    getCanGoForward,
    getServerCanGo,
  );

  const pathname = usePathname();
  const router = useRouter();
  const segments = useRouteSegments();

  const tAppBar = useTranslations("appBar");

  const handleBack = () => {
    if (canGoBack) {
      router.back();
      return;
    }

    const parent = segments
      .slice(0, -1)
      .findLast(({ to }) => to && to.split("?")[0] !== pathname);
    router.replace(parent?.to ?? "/");
  };

  return (
    <StyledStack direction="row">
      <IconButton
        aria-label={tAppBar("back")}
        color="inherit"
        disabled={!canGoBack && pathname === "/"}
        onClick={handleBack}
      >
        <ArrowBackIosNew />
      </IconButton>
      <IconButton
        aria-label={tAppBar("forward")}
        color="inherit"
        disabled={!canGoForward}
        onClick={() => router.forward()}
      >
        <ArrowForwardIos />
      </IconButton>
    </StyledStack>
  );
};

export default HistoryButtons;
