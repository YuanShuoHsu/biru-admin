// https://mui.com/material-ui/react-app-bar/#system-HideAppBar.tsx

"use client";

import { useTranslations } from "next-intl";
import { useSnackbar } from "notistack";
import { Suspense } from "react";
import { useSWRConfig } from "swr";

import AccountMenu from "./AccountMenu";
import LanguageMenu from "./LanguageMenu";
import ThemeSwitcher from "./ThemeSwitcher";

import BrandMark from "@/components/BrandMark";

import {
  APP_BAR_TOOLBAR_HEIGHT,
  APP_BAR_TOOLBAR_HEIGHT_SM_UP,
  APP_BAR_TOOLBAR_HEIGHT_XS_UP_LANDSCAPE,
} from "@/constants/appBar";
import { PERMANENT_DRAWER_BREAKPOINT } from "@/constants/drawer";
import {
  DEFAULT_AUTHENTICATED_ROUTE,
  IMPERSONATE_RETURN_KEY,
} from "@/constants/route";
import { SCROLL_TRIGGER_THRESHOLD } from "@/constants/scroll";

import { useRoutes } from "@/hooks/useRoutes";
import { useSession } from "@/hooks/useSession";

import { useRouter } from "@/i18n/navigation";

import { authClient } from "@/lib/auth-client";

import { Close, Menu } from "@mui/icons-material";
import {
  AppBar,
  Chip,
  DialogContentText,
  IconButton,
  Stack,
  Toolbar,
  Tooltip,
  useScrollTrigger,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useAuthStore } from "@/providers/auth-store-provider";
import { useDialogStore } from "@/providers/dialog-store-provider";

import { useToggleDrawer } from "@/utils/drawer";

const StyledAppBar = styled(AppBar, {
  shouldForwardProp: (prop) => prop !== "trigger",
})<{ trigger: boolean }>(({ theme, trigger }) => ({
  top: trigger ? -APP_BAR_TOOLBAR_HEIGHT : 0,
  backgroundImage: "none",
  transition: theme.transitions.create("top"),

  // 選單或彈窗開著時，MUI 隱藏捲軸並在 body 右側留白，不補滿會在右上角露出缺口
  'body[style*="overflow: hidden"] &': {
    width: "100vw",
  },

  [`${theme.breakpoints.up("xs")} and (orientation: landscape)`]: {
    top: trigger ? -APP_BAR_TOOLBAR_HEIGHT_XS_UP_LANDSCAPE : 0,
  },

  [theme.breakpoints.up("sm")]: {
    top: trigger ? -APP_BAR_TOOLBAR_HEIGHT_SM_UP : 0,
  },

  [theme.breakpoints.up(PERMANENT_DRAWER_BREAKPOINT)]: {
    zIndex: theme.zIndex.drawer + 1,
  },
}));

const StyledToolbar = styled(Toolbar)(({ theme }) => ({
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: theme.spacing(1),
}));

const NavigationButton = styled(IconButton)(({ theme }) => ({
  [theme.breakpoints.up(PERMANENT_DRAWER_BREAKPOINT)]: {
    display: "none",
  },
}));

const StartStack = styled(Stack)(({ theme }) => ({
  minWidth: 0,
  flexDirection: "row",
  alignItems: "center",
  gap: theme.spacing(1),
}));

const EndStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(0.5),
}));

const HideAppBar = () => {
  const session = useSession();
  const { setSession } = useAuthStore((state) => state);
  const { setDialog } = useDialogStore((state) => state);

  const router = useRouter();

  const navItem = useRoutes();

  const trigger = useScrollTrigger({
    threshold: SCROLL_TRIGGER_THRESHOLD,
  });

  const { enqueueSnackbar } = useSnackbar();
  const { mutate } = useSWRConfig();

  const toggleDrawer = useToggleDrawer();

  const tAdmins = useTranslations("admins");
  const tAppBar = useTranslations("appBar");

  const isMaintenanceMode = process.env.NEXT_PUBLIC_MAINTENANCE === "true";
  const showAuthControls = !isMaintenanceMode && !!session;
  const isImpersonating = !!session?.session.impersonatedBy;

  const handleStopImpersonating = () => {
    setDialog({
      content: (
        <DialogContentText>
          {tAdmins.rich("actions.stopImpersonating.confirm", {
            bold: (chunks) => <strong>{chunks}</strong>,
            email: session!.user.email,
          })}
        </DialogContentText>
      ),
      onConfirm: async () => {
        await authClient.admin.stopImpersonating({
          fetchOptions: {
            onError: ({ error: { message } }) => {
              enqueueSnackbar(message, {
                variant: "error",
              });
            },
            onSuccess: async () => {
              const { data, error } = await authClient.getSession();
              if (!error) setSession(data);
              await mutate(() => true);

              enqueueSnackbar(tAdmins("actions.stopImpersonating.success"), {
                variant: "success",
              });

              let storedReturnTo: string | null = null;
              try {
                storedReturnTo = sessionStorage.getItem(IMPERSONATE_RETURN_KEY);
                sessionStorage.removeItem(IMPERSONATE_RETURN_KEY);
              } catch {}

              const returnTo =
                storedReturnTo ||
                navItem("/admins").to ||
                DEFAULT_AUTHENTICATED_ROUTE;

              router.replace(returnTo);
              if (error) router.refresh();
            },
          },
        });
      },
      open: true,
      title: tAdmins("actions.stopImpersonating.title"),
    });
  };

  return (
    <StyledAppBar className="mui-fixed" position="sticky" trigger={trigger}>
      <StyledToolbar>
        <StartStack>
          {showAuthControls && (
            <NavigationButton
              aria-label={tAppBar("openNavigation")}
              color="inherit"
              edge="start"
              onClick={toggleDrawer("nav", true)}
            >
              <Menu />
            </NavigationButton>
          )}
          <BrandMark href={navItem(DEFAULT_AUTHENTICATED_ROUTE).to} />
        </StartStack>
        <EndStack direction="row">
          <ThemeSwitcher />
          <Suspense>
            <LanguageMenu />
          </Suspense>
          {isImpersonating && (
            <Tooltip
              title={tAdmins("actions.stopImpersonating.impersonating", {
                email: session.user.email,
              })}
            >
              <Chip
                color="warning"
                deleteIcon={<Close />}
                label={tAdmins("actions.stopImpersonating.title")}
                onClick={handleStopImpersonating}
                onDelete={handleStopImpersonating}
                size="small"
                variant="outlined"
              />
            </Tooltip>
          )}
          {showAuthControls && (
            <Suspense>
              <AccountMenu />
            </Suspense>
          )}
        </EndStack>
      </StyledToolbar>
    </StyledAppBar>
  );
};

export default HideAppBar;
