"use client";

import { useTranslations } from "next-intl";
import { Suspense } from "react";

import CustomizedDialogs from "@/components/CustomizedDialogs";
import HideAppBar from "@/components/HideAppBar";
import HistoryNavigation from "@/components/HistoryNavigation";
import PermanentDrawer from "@/components/PermanentDrawer";
import ScrollTop from "@/components/ScrollTop";
import TemporaryDrawer from "@/components/TemporaryDrawer";

import { STANDALONE_MEDIA_QUERY } from "@/constants/displayMode";

import { useSession } from "@/hooks/useSession";

import { KeyboardArrowUp } from "@mui/icons-material";
import {
  Box,
  Container,
  CssBaseline,
  Fab,
  Stack,
  Toolbar,
} from "@mui/material";
import { styled } from "@mui/material/styles";

const StyledBox = styled(Box)(({ theme }) => ({
  flex: 1,
  display: "flex",
  flexDirection: "column",
  backgroundColor: theme.vars.palette.background.default,
}));

const ContentStack = styled(Stack)({
  flex: 1,
  flexDirection: "row",
});

const StyledContainer = styled(Container)(({ theme }) => ({
  flex: 1,
  minWidth: 0,
  display: "flex",
  flexDirection: "column",

  [STANDALONE_MEDIA_QUERY]: {
    paddingBottom: theme.spacing(9),
  },
}));

interface AppProps {
  children: React.ReactNode;
}

const App = ({ children }: AppProps) => {
  const session = useSession();

  const tAppBar = useTranslations("appBar");

  const showNavigation =
    process.env.NEXT_PUBLIC_MAINTENANCE !== "true" && !!session;

  return (
    <StyledBox>
      <CssBaseline />
      <HideAppBar />
      <TemporaryDrawer />
      <Toolbar id="back-to-top-anchor" />
      <ContentStack>
        {showNavigation && <PermanentDrawer />}
        <StyledContainer disableGutters>{children}</StyledContainer>
      </ContentStack>
      <Suspense>
        <HistoryNavigation />
      </Suspense>
      <ScrollTop>
        <Fab aria-label={tAppBar("scrollToTop")} size="small">
          <KeyboardArrowUp />
        </Fab>
      </ScrollTop>
      <CustomizedDialogs />
    </StyledBox>
  );
};

export default App;
