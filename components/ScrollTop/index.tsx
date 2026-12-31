"use client";

// https://mui.com/material-ui/react-app-bar/#system-BackToTop.tsx

import { HINT_HEIGHT } from "@/constants/hint";
import { SCROLL_TRIGGER_THRESHOLD } from "@/constants/scroll";

import { Box, Fade, useScrollTrigger } from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledBox = styled(Box)(({ theme }) => ({
  position: "fixed",
  bottom: theme.spacing(12.5),
  right: theme.spacing(2),
  zIndex: theme.zIndex.appBar - 1,

  "body:has([data-bottom-hint]):not(:has([data-bottom-notice])) &": {
    bottom: `calc(var(${HINT_HEIGHT}) + ${theme.spacing(4)})`,
  },

  "body:has([data-bottom-hint]):has([data-bottom-bar]) &": {
    bottom: `calc(var(${HINT_HEIGHT}) + ${theme.spacing(13.5)})`,
  },
}));

interface ScrollTopProps {
  children?: React.ReactElement<unknown>;
}

const ScrollTop = ({ children }: ScrollTopProps) => {
  const isPastThreshold = useScrollTrigger({
    disableHysteresis: true,
    threshold: SCROLL_TRIGGER_THRESHOLD,
  });
  const isScrollingDown = useScrollTrigger({
    threshold: SCROLL_TRIGGER_THRESHOLD,
  });

  const handleClick = (event: React.MouseEvent<HTMLDivElement>) => {
    const anchor = (
      (event.target as HTMLDivElement).ownerDocument || document
    ).querySelector("#back-to-top-anchor");

    if (anchor) {
      anchor.scrollIntoView({
        behavior: "smooth",
      });
    }
  };

  return (
    <Fade in={isPastThreshold && !isScrollingDown}>
      <StyledBox onClick={handleClick} role="presentation">
        {children}
      </StyledBox>
    </Fade>
  );
};

export default ScrollTop;
