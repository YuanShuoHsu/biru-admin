"use client";

// https://mui.com/material-ui/react-drawer/#TemporaryDrawer.tsx

import { Suspense } from "react";

import NestedList from "./NestedList";

import { DRAWER_WIDTH, PERMANENT_DRAWER_BREAKPOINT } from "@/constants/drawer";

import { Box, Drawer } from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDrawerStore } from "@/providers/drawer-store-provider";

import { useToggleDrawer } from "@/utils/drawer";

const StyledDrawer = styled(Drawer)(({ theme }) => ({
  [theme.breakpoints.up(PERMANENT_DRAWER_BREAKPOINT)]: {
    display: "none",
  },
}));

const StyledBox = styled(Box)({
  width: DRAWER_WIDTH,
});

const TemporaryDrawer = () => {
  const { drawer } = useDrawerStore((state) => state);
  const open = drawer.nav;

  const toggleDrawer = useToggleDrawer();
  const handleClose = toggleDrawer("nav", false);

  return (
    <StyledDrawer
      ModalProps={{ keepMounted: true }}
      onClose={handleClose}
      open={open}
    >
      <StyledBox onClick={handleClose} role="presentation">
        <Suspense>
          <NestedList />
        </Suspense>
      </StyledBox>
    </StyledDrawer>
  );
};

export default TemporaryDrawer;
