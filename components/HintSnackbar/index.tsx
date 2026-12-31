"use client";

import { HINT_HEIGHT } from "@/constants/hint";

import { Snackbar, type SnackbarProps } from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledSnackbar = styled(Snackbar)<SnackbarProps>(({ theme }) => ({
  "&&": {
    // fixed 會蓋住頁尾；sticky 佔版面，捲到底時和內容的間距才會一致
    position: "sticky",
    bottom: theme.spacing(2),
    left: "auto",
    right: "auto",
    // 提示會一直留著，不能蓋住對話框底部的按鈕
    zIndex: theme.zIndex.appBar - 1,
    margin: theme.spacing(0, 2, 2),
    alignSelf: "center",
    transform: "none",

    [theme.breakpoints.down("sm")]: {
      alignSelf: "stretch",
    },
  },

  // 頁尾滿版、下方沒有留白
  "body:has(footer) &&": {
    marginTop: theme.spacing(2),
  },

  // 購物車列在內容的最後面，提示改成浮在它上方，版面由購物車列預留
  "body:has([data-bottom-bar]) &&": {
    position: "fixed",
    bottom: theme.spacing(11.5),
    left: 0,
    right: 0,
    marginBottom: 0,

    [theme.breakpoints.up("sm")]: {
      left: "50%",
      right: "auto",
      marginInline: 0,
      transform: "translateX(-50%)",
    },
  },
}));

// 文字換行時高度不同，購物車列與回到頂端按鈕要讓出實際的高度
const measureHeight = (element: HTMLElement | null) => {
  if (!element) return;

  const { style } = document.documentElement;
  const observer = new ResizeObserver(() =>
    style.setProperty(HINT_HEIGHT, `${element.offsetHeight}px`),
  );
  observer.observe(element);

  return () => {
    observer.disconnect();
    style.removeProperty(HINT_HEIGHT);
  };
};

// https://mui.com/material-ui/react-snackbar/#use-with-alerts
const HintSnackbar = (props: SnackbarProps) => (
  <StyledSnackbar
    anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
    data-bottom-hint
    ref={measureHeight}
    {...props}
  />
);

export default HintSnackbar;
