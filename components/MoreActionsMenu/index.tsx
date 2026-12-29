"use client";

// https://mui.com/material-ui/react-menu/#basic-menu

import { useTranslations } from "next-intl";
import { useId, useState } from "react";

import { Link } from "@/i18n/navigation";

import { MoreVert } from "@mui/icons-material";
import { Button, Menu, MenuItem, Tooltip } from "@mui/material";

export interface MoreAction {
  color?: "error";
  disabledReason?: string;
  href?: string;
  label: string;
  loading?: boolean;
  onClick?: () => void;
}

interface MoreActionsMenuProps {
  actions: MoreAction[];
}

const MoreActionsMenu = ({ actions }: MoreActionsMenuProps) => {
  const id = useId();

  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const open = Boolean(anchorEl);

  const tCommon = useTranslations("common");

  const handleClose = () => setAnchorEl(null);

  return (
    <>
      <Button
        aria-controls={open ? `${id}-menu` : undefined}
        aria-expanded={open ? "true" : undefined}
        aria-haspopup="true"
        color="inherit"
        id={`${id}-button`}
        onClick={({ currentTarget }) => setAnchorEl(currentTarget)}
        size="small"
        startIcon={<MoreVert />}
      >
        {tCommon("more")}
      </Button>
      <Menu
        anchorEl={anchorEl}
        id={`${id}-menu`}
        onClose={handleClose}
        open={open}
        slotProps={{ list: { "aria-labelledby": `${id}-button` } }}
      >
        {actions.map(
          ({ color, disabledReason, href, label, loading, onClick }) => (
            <Tooltip key={label} title={disabledReason ?? ""}>
              <span>
                <MenuItem
                  {...(href ? { component: Link, href } : {})}
                  disabled={!!disabledReason || loading}
                  onClick={() => {
                    handleClose();
                    onClick?.();
                  }}
                  sx={color && { color: `${color}.main` }}
                >
                  {label}
                </MenuItem>
              </span>
            </Tooltip>
          ),
        )}
      </Menu>
    </>
  );
};

export default MoreActionsMenu;
