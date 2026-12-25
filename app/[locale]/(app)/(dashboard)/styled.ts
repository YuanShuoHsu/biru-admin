"use client";

import { Stack } from "@mui/material";
import { styled } from "@mui/material/styles";

export const DashboardStack = styled(Stack)(({ theme }) => ({
  padding: theme.spacing(2),
  flex: 1,
  gap: theme.spacing(2),
}));

export const HeaderStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(2),
}));

// 頁面剛載入就換頁時，React 藏起還沒水合的 slot 會連後面的兄弟節點一起藏起來，所以各包一層
export const SlotBox = styled("div")({
  display: "contents",
});
