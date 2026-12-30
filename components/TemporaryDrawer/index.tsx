"use client";

// https://mui.com/material-ui/react-drawer/#TemporaryDrawer.tsx

import { useTranslations } from "next-intl";
import { Suspense } from "react";

import NestedList from "./NestedList";

import BrandMark from "@/components/BrandMark";

import { DRAWER_WIDTH, PERMANENT_DRAWER_BREAKPOINT } from "@/constants/drawer";

import { useRoutes } from "@/hooks/useRoutes";

import { Close } from "@mui/icons-material";
import { AppBar, Box, Drawer, IconButton, Toolbar } from "@mui/material";
import { keyframes, styled } from "@mui/material/styles";

import { useDrawerStore } from "@/providers/drawer-store-provider";

import { useToggleDrawer } from "@/utils/drawer";

const StyledDrawer = styled(Drawer)(({ theme }) => ({
  [theme.breakpoints.up(PERMANENT_DRAWER_BREAKPOINT)]: {
    display: "none",
  },
}));

const StyledBox = styled(Box)({
  width: DRAWER_WIDTH,
  height: "100%",
  display: "flex",
  flexDirection: "column",
});

const hop = keyframes({
  "0%, 60%, 100%": { transform: "translateY(0)" },
  "30%": { transform: "translateY(-8px)" },
  "80%": { transform: "translateY(-3px)" },
});

const StyledAppBar = styled(AppBar)({
  backgroundImage: "none",
}) as typeof AppBar;

const StyledToolbar = styled(Toolbar, {
  shouldForwardProp: (prop) => prop !== "open",
})<{ open: boolean }>(({ open, theme }) => ({
  gap: theme.spacing(1),

  ...(open && {
    "@media (prefers-reduced-motion: no-preference)": {
      "& img": {
        animation: `${hop} 600ms ${theme.transitions.easing.easeInOut} ${theme.transitions.duration.enteringScreen}ms`,
      },
    },
  }),
}));

const ScrollBox = styled(Box)({
  minHeight: 0,
  flex: 1,
  overflowY: "auto",
});

const TemporaryDrawer = () => {
  const { drawer } = useDrawerStore((state) => state);
  const open = drawer.nav;

  const navItem = useRoutes();

  const toggleDrawer = useToggleDrawer();
  const handleClose = toggleDrawer("nav", false);

  const tAppBar = useTranslations("appBar");

  return (
    <StyledDrawer
      ModalProps={{ keepMounted: true }}
      onClose={handleClose}
      open={open}
    >
      <StyledBox onClick={handleClose} role="presentation">
        <StyledAppBar component="div" position="sticky">
          <StyledToolbar open={open}>
            <IconButton
              aria-label={tAppBar("closeNavigation")}
              color="inherit"
              edge="start"
            >
              <Close />
            </IconButton>
            <BrandMark href={navItem("/dashboard").to} />
          </StyledToolbar>
        </StyledAppBar>
        <ScrollBox>
          <Suspense>
            <NestedList />
          </Suspense>
        </ScrollBox>
      </StyledBox>
    </StyledDrawer>
  );
};

export default TemporaryDrawer;
