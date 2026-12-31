// https://mui.com/material-ui/react-app-bar/#hide-app-bar

"use client";

import HistoryButtons from "./HistoryButtons";

import { DRAWER_WIDTH, PERMANENT_DRAWER_BREAKPOINT } from "@/constants/drawer";
import { STANDALONE_MEDIA_QUERY } from "@/constants/displayMode";
import { SCROLL_TRIGGER_THRESHOLD } from "@/constants/scroll";

import { Paper, Slide, useScrollTrigger } from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledPaper = styled(Paper)(({ theme }) => ({
  display: "none",
  position: "fixed",
  bottom: theme.spacing(2),
  left: theme.spacing(2),
  zIndex: theme.zIndex.appBar - 1,
  padding: theme.spacing(1),

  [STANDALONE_MEDIA_QUERY]: {
    display: "block",
  },

  [theme.breakpoints.up(PERMANENT_DRAWER_BREAKPOINT)]: {
    left: `calc(${DRAWER_WIDTH}px + ${theme.spacing(2)})`,
  },
}));

const HistoryNavigation = () => {
  const trigger = useScrollTrigger({ threshold: SCROLL_TRIGGER_THRESHOLD });

  return (
    <Slide appear={false} direction="up" in={!trigger}>
      <StyledPaper elevation={4}>
        <HistoryButtons />
      </StyledPaper>
    </Slide>
  );
};

export default HistoryNavigation;
