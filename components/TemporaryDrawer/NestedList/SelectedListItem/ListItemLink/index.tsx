// https://mui.com/material-ui/react-breadcrumbs/#RouterBreadcrumbs.tsx

import NavItemBadge from "@/components/NavItemBadge";

import { Link } from "@/i18n/navigation";

import { ExpandMore } from "@mui/icons-material";
import {
  ListItem,
  ListItemButton,
  type ListItemButtonProps,
  ListItemIcon,
  ListItemText,
  type SvgIconProps,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import type { NavBadge } from "@/types/navItem";

interface StyledListItemButtonProps extends ListItemButtonProps {
  level?: number;
}

export const StyledListItemButton = styled(ListItemButton, {
  shouldForwardProp: (prop) => prop !== "level",
})<StyledListItemButtonProps>(({ level = 0, theme }) => ({
  paddingLeft: theme.spacing(2 + level * 2),
  gap: theme.spacing(4),

  "& .MuiAvatar-root": {
    width: theme.spacing(3),
    height: theme.spacing(3),
  },

  "& .MuiListItemIcon-root": {
    minWidth: 0,
  },
}));

const StyledExpandMore = styled(ExpandMore, {
  shouldForwardProp: (prop) => prop !== "open",
})<{ open?: boolean }>(({ open, theme }) => ({
  transform: open ? "rotate(180deg)" : "rotate(0deg)",
  transition: theme.transitions.create("transform"),
}));

interface ListItemLinkProps {
  badge?: NavBadge;
  href?: string;
  icon?: React.ComponentType<SvgIconProps>;
  isExpandable?: boolean;
  label?: string;
  level?: number;
  onClick: (event: React.MouseEvent<HTMLDivElement>) => void;
  open?: boolean;
  selected: boolean;
}

const ListItemLink = ({
  badge,
  href,
  icon: Icon,
  isExpandable,
  label,
  level,
  onClick,
  open,
  selected,
}: ListItemLinkProps) => (
  <ListItem disablePadding>
    <StyledListItemButton
      {...(href ? { component: Link, href } : {})}
      level={level}
      onClick={onClick}
      selected={selected}
    >
      {Icon && (
        <ListItemIcon>
          <NavItemBadge badge={badge}>
            <Icon />
          </NavItemBadge>
        </ListItemIcon>
      )}
      <ListItemText primary={label} />
      {isExpandable && <StyledExpandMore open={open} />}
    </StyledListItemButton>
  </ListItem>
);

export default ListItemLink;
