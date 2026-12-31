// https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/display-mode
// https://developer.mozilla.org/en-US/docs/Web/API/Navigation/canGoBack

"use client";

import { useTranslations } from "next-intl";

import { usePathname, useRouter } from "@/i18n/navigation";

import { ArrowBack } from "@mui/icons-material";
import { IconButton } from "@mui/material";
import { styled } from "@mui/material/styles";

import type { NavItem } from "@/types/navItem";

declare global {
  interface Window {
    navigation?: { canGoBack: boolean };
  }
}

const StyledIconButton = styled(IconButton)({
  display: "none",

  "@media (display-mode: standalone)": {
    display: "inline-flex",
  },
});

interface HistoryBackButtonProps {
  segments: NavItem[];
}

const HistoryBackButton = ({ segments }: HistoryBackButtonProps) => {
  const pathname = usePathname();
  const router = useRouter();

  const tAppBar = useTranslations("appBar");

  const handleClick = () => {
    // Safari 26.2 以前沒有 Navigation API
    const canGoBack = window.navigation?.canGoBack ?? window.history.length > 1;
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
    <StyledIconButton
      aria-label={tAppBar("back")}
      color="inherit"
      edge="start"
      onClick={handleClick}
    >
      <ArrowBack />
    </StyledIconButton>
  );
};

export default HistoryBackButton;
