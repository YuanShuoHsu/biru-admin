"use client";

// https://mui.com/material-ui/react-drawer/#ClippedDrawer.tsx

import { Suspense } from "react";

import NestedList from "@/components/TemporaryDrawer/NestedList";

import { DRAWER_WIDTH, PERMANENT_DRAWER_BREAKPOINT } from "@/constants/drawer";

import { Drawer, Toolbar } from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledDrawer = styled(Drawer)(({ theme }) => ({
  display: "none",
  width: DRAWER_WIDTH,
  flexShrink: 0,

  [theme.breakpoints.up(PERMANENT_DRAWER_BREAKPOINT)]: {
    display: "block",
  },

  "& .MuiDrawer-paper": {
    boxSizing: "border-box",
    width: DRAWER_WIDTH,
  },
}));

const PermanentDrawer = () => (
  <StyledDrawer variant="permanent">
    <Toolbar />
    <Suspense>
      <NestedList />
    </Suspense>
  </StyledDrawer>
);

export default PermanentDrawer;
