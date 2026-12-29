"use client";

import { use } from "react";

import { CardFieldsContext } from "@/components/DataGrid/CardCell";
import MoreActionsMenu, { type MoreAction } from "@/components/MoreActionsMenu";

import { Link } from "@/i18n/navigation";

import type { SvgIconComponent } from "@mui/icons-material";
import {
  IconButton,
  type IconButtonProps,
  Stack,
  Tooltip,
} from "@mui/material";
import { styled } from "@mui/material/styles";

const ActionsStack = styled(Stack)(({ theme }) => ({
  height: "100%",
  alignItems: "center",
  gap: theme.spacing(0.5),
}));

const StyledIconButton = styled(IconButton, {
  shouldForwardProp: (prop) => prop !== "visible",
})<{ visible: boolean }>(({ visible }) => ({
  visibility: visible ? "visible" : "hidden",
}));

export interface RowAction extends Omit<MoreAction, "color"> {
  color?: IconButtonProps["color"];
  icon: SvgIconComponent;
  // 同一欄有別列用到這個動作時留著空位，圖示才會對齊
  visible?: boolean;
}

interface RowActionsProps {
  actions: (RowAction | false | null | undefined)[];
}

const RowActions = ({ actions: maybeActions }: RowActionsProps) => {
  const isCard = !!use(CardFieldsContext);

  const actions = maybeActions.filter((action) => !!action);

  if (isCard)
    return (
      <MoreActionsMenu
        actions={actions
          .filter(({ visible = true }) => visible)
          .map(({ color, disabledReason, href, label, loading, onClick }) => ({
            color: color === "error" ? color : undefined,
            disabledReason,
            href,
            label,
            loading,
            onClick,
          }))}
      />
    );

  return (
    <ActionsStack direction="row">
      {actions.map(
        (
          {
            color,
            disabledReason,
            href,
            icon: Icon,
            label,
            loading,
            onClick,
            visible = true,
          },
          index,
        ) => {
          const disabled = !!disabledReason;

          const button = (
            <StyledIconButton
              {...(href ? { component: Link, href } : {})}
              color={color}
              disabled={disabled}
              loading={loading}
              onClick={(event) => {
                event.stopPropagation();

                onClick?.();
              }}
              size="small"
              visible={visible}
            >
              <Icon fontSize="small" />
            </StyledIconButton>
          );

          // https://mui.com/material-ui/react-tooltip/#disabled-elements
          return (
            <Tooltip
              key={index}
              title={visible ? (disabledReason ?? label) : ""}
            >
              {disabled || loading !== undefined ? (
                <span>{button}</span>
              ) : (
                button
              )}
            </Tooltip>
          );
        },
      )}
    </ActionsStack>
  );
};

export default RowActions;
