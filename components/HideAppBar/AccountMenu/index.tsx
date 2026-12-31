// https://mui.com/material-ui/react-app-bar/#MenuAppBar.tsx
// https://mui.com/material-ui/react-app-bar/#ResponsiveAppBar.tsx
// https://mui.com/material-ui/react-menu/#AccountMenu.tsx
// https://mui.com/material-ui/react-menu/#grouped-menu
// https://mui.com/material-ui/react-tooltip/#DisabledTooltips.tsx

"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useSnackbar } from "notistack";
import { useState, type MouseEvent } from "react";
import { useSWRConfig } from "swr";

import BadgeAvatars from "@/components/BadgeAvatars";

import {
  useAuthNavItems,
  useLogoutNavItem,
  useStorefrontNavItem,
} from "@/hooks/useAuth";
import { useReferralOffer } from "@/hooks/useReferralOffer";

import { Link, usePathname } from "@/i18n/navigation";

import { authClient } from "@/lib/auth-client";

import { AccountCircle } from "@mui/icons-material";
import {
  Avatar,
  DialogContentText,
  Divider,
  IconButton,
  ListItemIcon,
  listItemIconClasses,
  ListItemText,
  ListSubheader,
  Menu,
  MenuItem,
  Tooltip,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import useDeviceSessions from "@/hooks/useDeviceSessions";
import { useSession } from "@/hooks/useSession";

import { useAuthStore } from "@/providers/auth-store-provider";
import { useDialogStore } from "@/providers/dialog-store-provider";

import type { NavItem } from "@/types/navItem";

import { useAddAccountNavItem } from "@/utils/account";
import { getDisplayName } from "@/utils/auth";

const StyledAvatar = styled(Avatar, {
  shouldForwardProp: (prop) => prop !== "isSignedIn",
})<{ isSignedIn: boolean }>(({ isSignedIn, theme }) => ({
  width: 24,
  height: 24,
  backgroundColor: isSignedIn
    ? theme.vars.palette.background.paper
    : "transparent",
  color: isSignedIn ? theme.vars.palette.primary.main : "inherit",
  fontSize: 12,

  ...(isSignedIn && {
    [theme.getColorSchemeSelector("dark")]: {
      backgroundColor: theme.vars.palette.common.white,
      color: theme.vars.palette.primary.contrastText,
    },
  }),
}));

const StyledMenu = styled(Menu)(({ theme }) => ({
  marginTop: theme.spacing(6),

  [theme.breakpoints.up("sm")]: {
    marginTop: theme.spacing(7),
  },

  "& .MuiMenu-paper": {
    scrollPaddingTop: theme.spacing(13),
  },

  "& .MuiDivider-root": {
    marginBlock: theme.spacing(1),
  },
}));

const StyledListSubheader = styled(ListSubheader)(({ theme }) => ({
  zIndex: 2,
  height: theme.spacing(7),
  marginBottom: theme.spacing(1),
  borderBottom: `1px solid ${theme.vars.palette.divider}`,
  backgroundImage: "var(--Paper-overlay)",
  display: "flex",
  alignItems: "center",

  [`& .${listItemIconClasses.root}`]: {
    minWidth: theme.spacing(4.5),
  },
}));

const StyledGroupSubheader = styled(ListSubheader)(({ theme }) => ({
  top: theme.spacing(7),
}));

const StyledListAvatar = styled(StyledAvatar)(({ theme }) => ({
  border: `1px solid ${theme.vars.palette.primary.main}`,

  [theme.getColorSchemeSelector("dark")]: {
    borderColor: theme.vars.palette.common.white,
  },
}));

const renderMenuItems = (
  pathname: string,
  items: NavItem[],
  onClose: () => void,
) =>
  items.map(({ icon: Icon, label, onClick, path, to }, index) => {
    const key = to || index;
    const basePath = (path ?? to)?.split("?")[0];
    const selected = basePath
      ? pathname === basePath || pathname.startsWith(`${basePath}/`)
      : false;

    return (
      <MenuItem
        key={key}
        onClick={() => {
          onClose();
          onClick?.();
        }}
        selected={selected}
        {...(to ? { component: Link, href: to } : {})}
      >
        {Icon && (
          <ListItemIcon>
            <Icon fontSize="small" />
          </ListItemIcon>
        )}
        <ListItemText primary={label} />
      </MenuItem>
    );
  });

const AccountMenu = () => {
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const open = Boolean(anchorEl);

  const session = useSession();
  const referralOffer = useReferralOffer();
  const { setSession } = useAuthStore((state) => state);
  const { setDialog } = useDialogStore((state) => state);
  const displayName = getDisplayName(session?.user);

  const pathname = usePathname();

  const router = useRouter();

  const { enqueueSnackbar } = useSnackbar();

  const { data: deviceSessions = [] } = useDeviceSessions();

  const otherSessions = deviceSessions.filter(
    ({ session: { token } }) => token !== session?.session.token,
  );

  const { mutate } = useSWRConfig();

  const tAuth = useTranslations("auth");
  const tooltipTitle = session ? session.user.email : tAuth("label");

  const storefrontNavItem = useStorefrontNavItem();

  const addAccountItem = useAddAccountNavItem();
  const authNavItems = useAuthNavItems();
  const logoutItem = useLogoutNavItem();

  const handleClick = (event: MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => setAnchorEl(null);

  const handleSetActiveConfirm = async (
    sessionToken: string,
    email: string,
  ) => {
    await authClient.multiSession.setActive({
      sessionToken,
      fetchOptions: {
        onError: ({ error: { message } }) => {
          enqueueSnackbar(message, {
            variant: "error",
          });
        },
        onSuccess: async () => {
          const { data, error } = await authClient.getSession();
          if (!error) setSession(data);

          router.refresh();
          await mutate(() => true);

          enqueueSnackbar(
            <span>
              {tAuth.rich("switchSession.success", {
                bold: (chunks) => <strong>{chunks}</strong>,
                email,
              })}
            </span>,
            { variant: "success" },
          );
        },
      },
    });
  };

  const handleSetActiveDialog = (sessionToken: string, email: string) =>
    setDialog({
      content: (
        <DialogContentText>
          {tAuth.rich("switchSession.confirmContentText", {
            bold: (chunks) => <strong>{chunks}</strong>,
            email,
          })}
        </DialogContentText>
      ),
      onConfirm: () => handleSetActiveConfirm(sessionToken, email),
      open: true,
      title: tAuth("switchSession.label"),
    });

  return (
    <>
      <Tooltip title={tooltipTitle}>
        <span>
          <IconButton
            aria-controls={open ? "account-menu" : undefined}
            aria-expanded={open ? "true" : undefined}
            aria-haspopup="true"
            aria-label={tAuth("label")}
            color="inherit"
            onClick={handleClick}
          >
            <BadgeAvatars invisible={!session} variant="dot">
              <StyledAvatar
                alt={displayName}
                isSignedIn={!!session}
                src={session?.user.image || undefined}
              >
                {!session ? <AccountCircle /> : displayName[0]}
              </StyledAvatar>
            </BadgeAvatars>
          </IconButton>
        </span>
      </Tooltip>
      <StyledMenu
        anchorEl={anchorEl}
        anchorOrigin={{ horizontal: "right", vertical: "top" }}
        id="account-menu"
        keepMounted
        onClose={handleClose}
        open={open}
        transformOrigin={{ horizontal: "right", vertical: "top" }}
      >
        {session && (
          <StyledListSubheader>
            <ListItemIcon>
              <StyledListAvatar
                alt={displayName}
                isSignedIn
                src={session.user.image || undefined}
              >
                {displayName[0]}
              </StyledListAvatar>
            </ListItemIcon>
            <ListItemText
              primary={displayName}
              secondary={session.user.email}
              slotProps={{
                primary: { noWrap: true },
                secondary: { noWrap: true, variant: "caption" },
              }}
            />
          </StyledListSubheader>
        )}
        {session && (
          <StyledGroupSubheader color="primary">
            {tAuth("accountMenu.group.member")}
          </StyledGroupSubheader>
        )}
        {session &&
          renderMenuItems(
            pathname,
            [
              storefrontNavItem("/auth/member-barcode"),
              storefrontNavItem("/auth/member-tier"),
              storefrontNavItem("/auth/orders"),
              storefrontNavItem("/auth/coupons"),
              storefrontNavItem("/auth/points"),
              ...(referralOffer ? [storefrontNavItem("/auth/referral")] : []),
              storefrontNavItem("/game"),
            ],
            handleClose,
          )}
        {session && <Divider />}
        {session && (
          <StyledGroupSubheader color="primary">
            {tAuth("accountMenu.group.account")}
          </StyledGroupSubheader>
        )}
        {session &&
          renderMenuItems(
            pathname,
            [storefrontNavItem("/auth/settings"), logoutItem],
            handleClose,
          )}
        {session && <Divider />}
        {session && (
          <StyledGroupSubheader color="primary">
            {tAuth("accountMenu.group.otherAccounts")}
          </StyledGroupSubheader>
        )}
        {session &&
          otherSessions.map(({ session: { token }, user }) => {
            const name = getDisplayName(user);

            return (
              <MenuItem
                key={token}
                onClick={() => {
                  handleClose();
                  handleSetActiveDialog(token, user.email);
                }}
              >
                <ListItemIcon>
                  <StyledListAvatar
                    alt={name}
                    isSignedIn
                    src={user.image || undefined}
                  >
                    {name[0]}
                  </StyledListAvatar>
                </ListItemIcon>
                <ListItemText
                  primary={name}
                  secondary={user.email}
                  slotProps={{ secondary: { variant: "caption" } }}
                />
              </MenuItem>
            );
          })}
        {session && renderMenuItems(pathname, [addAccountItem], handleClose)}
        {!session && renderMenuItems(pathname, authNavItems, handleClose)}
      </StyledMenu>
    </>
  );
};

export default AccountMenu;
