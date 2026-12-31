// https://mui.com/material-ui/react-breadcrumbs/#CondensedWithMenu.tsx
// https://mui.com/material-ui/react-breadcrumbs/#system-IconBreadcrumbs.tsx
// https://mui.com/material-ui/react-breadcrumbs/#system-RouterBreadcrumbs.tsx
// https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/length#cap

"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import HistoryBackButton from "./HistoryBackButton";

import { useRouteSegments } from "@/hooks/useRoutes";

import { Link } from "@/i18n/navigation";

import { MoreHoriz } from "@mui/icons-material";
import {
  Breadcrumbs,
  IconButton,
  type LinkProps,
  Menu,
  type MenuItemProps,
  Link as MuiLink,
  MenuItem as MuiMenuItem,
  Stack,
  Typography,
} from "@mui/material";
import { type CSSObject, styled, type Theme } from "@mui/material/styles";

import type { NavItem } from "@/types/navItem";

const StyledStack = styled(Stack)(({ theme }) => ({
  flex: 1,
  alignItems: "center",
  gap: theme.spacing(0.5),
}));

const StyledBreadcrumbs = styled(Breadcrumbs)({
  flex: 1,
});

const iconTextStyles = ({ theme }: { theme: Theme }): CSSObject => ({
  display: "flex",
  alignItems: "baseline",
  gap: theme.spacing(0.5),
  overflowWrap: "anywhere",

  "& > .MuiSvgIcon-root": {
    position: "relative",
    top: "calc((1em - 1cap) / 2)",
  },
});

const StyledTypography = styled(Typography)(iconTextStyles);

const StyledLink = styled(MuiLink)<LinkProps>(iconTextStyles);

const StyledMenuItem = styled(MuiMenuItem)<MenuItemProps>(iconTextStyles);

const ITEMS_BEFORE_COLLAPSE = 1;
const ITEMS_AFTER_COLLAPSE = 2;
const MAX_ITEMS = ITEMS_BEFORE_COLLAPSE + ITEMS_AFTER_COLLAPSE + 1;

const RouterBreadcrumbs = () => {
  const [anchorEl, setAnchorEl] = useState<HTMLButtonElement | null>(null);
  const open = Boolean(anchorEl);

  const segments = useRouteSegments();

  const tAppBar = useTranslations("appBar");

  const lastSegment = segments.at(-1);
  const isCollapsed = segments.length > MAX_ITEMS;
  const afterStart = segments.length - ITEMS_AFTER_COLLAPSE;
  const collapsedItems = isCollapsed
    ? segments.slice(ITEMS_BEFORE_COLLAPSE, afterStart)
    : [];

  const handleOpen = (event: React.MouseEvent<HTMLButtonElement> | null) => {
    if (event) setAnchorEl(event.currentTarget);
  };
  const handleClose = () => setAnchorEl(null);

  const renderSegment = (segment: NavItem) => {
    const { icon: Icon, label, path, to } = segment;
    const isLast = segment === lastSegment;
    const isText = isLast || !to;

    return isText ? (
      <StyledTypography
        color={isLast ? "textPrimary" : "textSecondary"}
        key={path}
      >
        {Icon && <Icon fontSize="inherit" />}
        {label}
      </StyledTypography>
    ) : (
      <StyledLink color="textSecondary" href={to} key={path} underline="always">
        {Icon && <Icon fontSize="inherit" />}
        {label}
      </StyledLink>
    );
  };

  return (
    <StyledStack direction="row">
      <HistoryBackButton segments={segments} />
      {isCollapsed && (
        <Menu
          anchorEl={anchorEl}
          aria-labelledby="breadcrumbs-menu-trigger"
          onClose={handleClose}
          open={open}
        >
          {collapsedItems.map(({ icon: Icon, label, path, to }) => (
            <StyledMenuItem
              disabled={!to}
              key={path}
              onClick={handleClose}
              {...(to ? { component: Link, href: to } : {})}
            >
              {Icon && <Icon fontSize="inherit" />}
              {label}
            </StyledMenuItem>
          ))}
        </Menu>
      )}
      <StyledBreadcrumbs aria-label={tAppBar("breadcrumb")}>
        {isCollapsed
          ? [
              ...segments.slice(0, ITEMS_BEFORE_COLLAPSE).map(renderSegment),
              <IconButton
                aria-expanded={open ? "true" : undefined}
                aria-haspopup="true"
                aria-label={tAppBar("showMoreBreadcrumbs")}
                color="inherit"
                id="breadcrumbs-menu-trigger"
                key="collapsed-trigger"
                onClick={handleOpen}
                size="small"
              >
                <MoreHoriz fontSize="inherit" />
              </IconButton>,
              ...segments.slice(afterStart).map(renderSegment),
            ]
          : segments.map(renderSegment)}
      </StyledBreadcrumbs>
    </StyledStack>
  );
};

export default RouterBreadcrumbs;
