"use client";

import { useTranslations } from "next-intl";
import { Children, Fragment, isValidElement, useState } from "react";

import { MoreVert } from "@mui/icons-material";
import { IconButton, Popover, Stack } from "@mui/material";
import { styled } from "@mui/material/styles";

const ActionsStack = styled(Stack)(({ theme }) => ({
  padding: theme.spacing(1, 0),

  // 文字取自 Tooltip 加在按鈕上的 aria-label；停用的按鈕由外層 span 帶著
  "& [aria-label]": {
    alignItems: "center",
    display: "flex",

    "&::after": {
      ...theme.typography.body1,
      color: theme.vars.palette.text.primary,
      content: "attr(aria-label)",
      paddingInline: theme.spacing(1.5, 2),
    },
  },

  "& .MuiIconButton-root": {
    borderRadius: 0,
    minHeight: 48,
    minWidth: 48,

    "&[aria-label]": {
      justifyContent: "flex-start",
      paddingLeft: theme.spacing(2),
    },
  },
}));

interface RowActionProps {
  children?: React.ReactNode;
  onClick?: React.MouseEventHandler;
  title?: React.ReactNode;
  visible?: boolean;
}

const isHidden = (node: React.ReactNode): boolean =>
  isValidElement<RowActionProps>(node) &&
  (node.props.visible === false || isHidden(node.props.children));

const getRowActions = (cell: React.ReactNode) => {
  if (!isValidElement<RowActionProps>(cell)) return [];

  const { children, onClick, title } = cell.props;

  return Children.toArray(title || onClick ? cell : children).filter(
    (action) => !isHidden(action),
  );
};

interface RowActionsMenuProps {
  children: React.ReactNode;
}

const RowActionsMenu = ({ children }: RowActionsMenuProps) => {
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);

  const tCommon = useTranslations("common");

  const actions = getRowActions(children);
  if (!actions.length) return null;

  const handleClose = () => setAnchorEl(null);

  return (
    <>
      <IconButton
        aria-expanded={!!anchorEl}
        aria-haspopup="true"
        aria-label={tCommon("more")}
        onClick={(event) => {
          event.stopPropagation();
          setAnchorEl(event.currentTarget);
        }}
      >
        <MoreVert />
      </IconButton>
      <Popover
        anchorEl={anchorEl}
        anchorOrigin={{ horizontal: "left", vertical: "bottom" }}
        onClose={handleClose}
        open={!!anchorEl}
      >
        <ActionsStack onClickCapture={handleClose}>
          {actions.map((action, index) => (
            <Fragment key={index}>{action}</Fragment>
          ))}
        </ActionsStack>
      </Popover>
    </>
  );
};

export default RowActionsMenu;
